<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Seed\SampleContent;
use App\Services\CartService;
use App\Services\CheckoutException;
use App\Services\OrderService;
use App\Services\PaymentProofService;
use App\Services\PaymentSimulator;
use App\Services\ShippingService;
use App\Support\Meta;
use App\Support\SessionStore;
use App\Support\Translator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;
use Psr\Http\Message\ServerRequestInterface;
use Throwable;

/**
 * Guest checkout v2 (R12–R16): shipping → payment (COD, bank transfer with
 * proof, simulated card) → review → place. The session holds the checkout
 * state; an approved payment is bound to a fingerprint of the bag, and Place
 * is idempotent per key. Ported unchanged in behaviour from the Slim app.
 */
final class CheckoutController
{
    public function __construct(
        private readonly CartService $cart,
        private readonly SessionStore $session,
        private readonly OrderService $orders,
        private readonly PaymentSimulator $payments,
        private readonly PaymentProofService $proofs,
    ) {
    }

    public function shipping(): Response|RedirectResponse
    {
        $cart = $this->cart->cart();
        if ($cart['count'] === 0) {
            return $this->emptyCart();
        }
        $feedback = $this->session->get('shipping_feedback', []);
        $this->session->unset('shipping_feedback');

        return $this->render('CheckoutShipping', $cart, array_merge(['step' => 1], $feedback));
    }

    public function saveShipping(Request $request): RedirectResponse
    {
        $cart = $this->cart->cart();
        if ($cart['count'] === 0) {
            return $this->emptyCart();
        }
        $validated = ShippingService::validate($request->all());
        if ($validated['errors'] !== []) {
            $this->session->set('shipping_feedback', $validated);

            return $this->redirect('/checkout');
        }
        // Editing shipping requires a fresh payment choice; keep no prior authorization.
        $this->clearApproval();
        $this->session->set('checkout', ['shipping' => $validated['shipping']]);
        $this->session->unset('shipping_feedback');
        $this->session->unset('payment_feedback');

        return $this->redirect('/checkout/payment');
    }

    public function payment(): Response|RedirectResponse
    {
        $cart = $this->cart->cart();
        if (($guard = $this->guard($cart)) !== null) {
            return $guard;
        }
        $feedback = $this->session->get('payment_feedback', []);
        $this->session->unset('payment_feedback');

        return $this->render('CheckoutPayment', $cart, array_merge(['step' => 2], $feedback));
    }

    public function submitPayment(Request $request, ServerRequestInterface $psr): RedirectResponse
    {
        $cart = $this->cart->cart();
        if (($guard = $this->guard($cart)) !== null) {
            return $guard;
        }
        $method = $request->input('method');
        if ($method === 'card') {
            return $this->simulate($request);
        }
        $this->clearApproval();
        $state = $this->state();
        if ($method === 'cod') {
            $state['payment'] = ['method' => 'cod'];

            return $this->approve($cart, $state);
        }
        if ($method !== 'transfer') {
            return $this->paymentFeedback(['method' => Translator::translate('payment.error.method')], null, '');
        }

        $reference = is_string($request->input('sender_reference')) ? trim($request->input('sender_reference')) : '';
        $errors = [];
        if ($reference === '') {
            $errors['sender_reference'] = Translator::translate('payment.error.sender_reference');
        } elseif (mb_strlen($reference) > OrderService::MAX_SENDER_REFERENCE_LENGTH) {
            $errors['sender_reference'] = Translator::translate(
                'payment.error.sender_reference_length',
                ['max' => OrderService::MAX_SENDER_REFERENCE_LENGTH]
            );
        }
        $proof = null;
        try {
            $proof = $this->proofs->stage($psr->getUploadedFiles()['proof'] ?? null);
        } catch (CheckoutException $invalid) {
            $errors['proof'] = $invalid->getMessage();
        }
        if ($errors !== []) {
            if ($proof !== null) {
                $this->proofs->release($proof);
            }

            return $this->paymentFeedback($errors, null, 'transfer', $reference);
        }
        $state['payment'] = ['method' => 'transfer', 'proof' => $proof, 'sender_reference' => $reference];

        return $this->approve($cart, $state);
    }

    public function simulate(Request $request): RedirectResponse
    {
        $cart = $this->cart->cart();
        if (($guard = $this->guard($cart)) !== null) {
            return $guard;
        }
        $this->clearApproval();
        $state = $this->state();
        // The simulator returns only errors/result and optionally last4/brand.
        // Neither submitted body nor PAN/CVC/expiry ever enters session or logs.
        $result = $this->payments->simulate($request->only(['card_number', 'expiry', 'cvc']));
        if ($result['result'] !== 'approved') {
            $message = match ($result['result']) {
                'declined' => Translator::translate('payment.error.declined'),
                'insufficient_funds' => Translator::translate('payment.error.insufficient_funds'),
                default => Translator::translate('payment.error.check_card'),
            };

            return $this->paymentFeedback($result['errors'], $message, 'card');
        }
        $state['payment'] = [
            'method' => 'card',
            'result' => 'approved',
            'last4' => $result['last4'],
            'brand' => $result['brand'],
        ];

        return $this->approve($cart, $state);
    }

    public function review(): Response|RedirectResponse
    {
        $cart = $this->cart->cart();
        if (($guard = $this->guard($cart, true)) !== null) {
            return $guard;
        }
        $state = $this->state();
        if (!isset($state['idempotency_key'])) {
            $state['idempotency_key'] = bin2hex(random_bytes(32));
            $this->session->set('checkout', $state);
        }

        return $this->render('CheckoutReview', $cart, ['step' => 3]);
    }

    public function place(Request $request): Response|RedirectResponse
    {
        $key = $request->input('idempotency_key');
        $completed = $this->session->get('completed_orders', []);
        // A committed retry is checked before the now-empty cart or new checkout.
        if (is_string($key) && isset($completed[$key])) {
            return $this->redirect('/order/' . rawurlencode($completed[$key]));
        }
        $state = $this->state();
        if (!is_string($key) || !isset($state['idempotency_key']) || !hash_equals($state['idempotency_key'], $key)) {
            return $this->redirect('/checkout/review');
        }
        if (!self::paymentReady($state) || !isset($state['shipping'], $state['lines'])) {
            return $this->redirect('/checkout/payment');
        }
        // Do not reconcile/clamp before the transaction: Place must fail rather
        // than silently buying fewer pieces than the reviewed order.
        $quantities = [];
        foreach ($state['lines'] as $line) {
            $quantities[$line['product_id']] = $line['quantity'];
        }
        if ($this->session->get('cart', []) !== $quantities) {
            return $this->changedCart();
        }

        try {
            $order = $this->orders->placeOrder($state['lines'], $state['shipping'], $state['payment'], $key);
        } catch (CheckoutException $failure) {
            $this->clearApproval();
            $this->cart->cart();
            $this->cart->setMessage(Translator::translate('checkout.error.review_bag', ['message' => $failure->getMessage()]));

            return $this->redirect('/cart');
        } catch (Throwable) {
            // Keep the exact key and approval: retry is safe even after a lost
            // response. Do not log exceptions containing user/payment input.
            return $this->render('CheckoutReview', $this->cart->cart(), [
                'step' => 3,
                'message' => Translator::translate('checkout.error.retry_place'),
            ], 503);
        }

        $completed[$key] = $order['order_number'];
        $this->session->set('completed_orders', $completed);
        $this->session->set('cart', []);
        $this->session->unset('cart_notices');
        $this->session->unset('checkout');

        return $this->redirect('/order/' . rawurlencode($order['order_number']));
    }

    public function confirmation(string $orderNumber): \Inertia\Response
    {
        $owned = $this->session->get('completed_orders', []);
        $order = in_array($orderNumber, $owned, true) ? $this->orders->findByNumber($orderNumber) : null;
        abort_if($order === null, 404);

        return Inertia::render('Order', [
            'meta' => Meta::page(
                Translator::translate('order.title', ['number' => $order['order_number']]),
                Translator::translate('order.description'),
                noindex: true,
            ),
            'order' => $order,
            'regions' => ShippingService::regionLabels(),
            'deliveryEstimate' => Translator::translate('checkout.delivery_estimate'),
        ]);
    }

    private function guard(array $cart, bool $approved = false): ?RedirectResponse
    {
        if ($cart['count'] === 0) {
            return $this->emptyCart();
        }
        $state = $this->state();
        if (!isset($state['shipping'])) {
            return $this->redirect('/checkout');
        }
        if ($approved) {
            if (!self::paymentReady($state)) {
                return $this->redirect('/checkout/payment');
            }
            if (($state['fingerprint'] ?? '') !== $this->fingerprint($cart, (string) $state['payment']['method'])) {
                return $this->changedCart();
            }
        }

        return null;
    }

    private function changedCart(): RedirectResponse
    {
        $this->clearApproval();
        $this->cart->setMessage(Translator::translate('checkout.error.bag_changed'));

        return $this->redirect('/cart');
    }

    private function clearApproval(): void
    {
        $state = $this->state();
        // A revoked transfer choice leaves its staged proof behind; it is
        // removed now rather than by the 24-hour purge.
        if (($state['payment']['method'] ?? '') === 'transfer') {
            $this->proofs->release((string) ($state['payment']['proof'] ?? ''));
        }
        unset($state['payment'], $state['fingerprint'], $state['idempotency_key'], $state['lines']);
        $this->session->set('checkout', $state);
    }

    private function approve(array $cart, array $state): RedirectResponse
    {
        $state['fingerprint'] = $this->fingerprint($cart, (string) $state['payment']['method']);
        $state['lines'] = $this->snapshot($cart);
        $this->session->set('checkout', $state);
        $this->session->unset('payment_feedback');

        return $this->redirect('/checkout/review');
    }

    private function paymentFeedback(array $errors, ?string $message, string $method, string $senderReference = ''): RedirectResponse
    {
        $this->session->set('payment_feedback', [
            'errors' => $errors,
            'message' => $message,
            'method' => $method,
            'sender_reference' => $senderReference,
        ]);

        return $this->redirect('/checkout/payment');
    }

    private static function paymentReady(array $state): bool
    {
        $payment = $state['payment'] ?? null;
        if (!is_array($payment)) {
            return false;
        }

        return match ($payment['method'] ?? null) {
            'cod' => true,
            'transfer' => PaymentProofService::isValidName($payment['proof'] ?? null)
                && is_string($payment['sender_reference'] ?? null),
            'card' => ($payment['result'] ?? '') === 'approved',
            default => false,
        };
    }

    private function emptyCart(): RedirectResponse
    {
        $this->clearApproval();
        $this->cart->setMessage(Translator::translate('checkout.error.bag_empty'));

        return $this->redirect('/cart');
    }

    private function state(): array
    {
        $state = $this->session->get('checkout', []);

        return is_array($state) ? $state : [];
    }

    private function snapshot(array $cart): array
    {
        return array_map(static fn (array $line): array => [
            'product_id' => $line['product_id'],
            'quantity' => $line['quantity'],
            'price_centavos' => $line['price_centavos'],
        ], $cart['lines']);
    }

    private function fingerprint(array $cart, string $method): string
    {
        return hash('sha256', json_encode([$method, $this->snapshot($cart)], JSON_THROW_ON_ERROR));
    }

    /**
     * A checkout step. Status codes other than 200 (feedback 422, retry 503)
     * are kept for plain page loads; Inertia visits need 200 to show the page.
     */
    private function render(string $component, array $cart, array $data, int $status = 200): Response
    {
        $state = $this->state();
        $shipping = $data['shipping'] ?? $state['shipping'] ?? [];
        $region = $shipping['region'] ?? 'metro_manila';
        $fee = ShippingService::fee(isset(ShippingService::REGIONS[$region]) ? $region : 'metro_manila', $cart['subtotal_centavos']);
        $payment = $state['payment'] ?? [];
        $step = (int) $data['step'];
        [$stepKey, $descriptionKey] = match ($step) {
            1 => ['checkout.step.shipping', 'checkout.description_shipping'],
            2 => ['checkout.step.payment', 'checkout.description_payment'],
            default => ['checkout.step.review', 'checkout.description_review'],
        };
        $feedbackStatus = ($data['errors'] ?? []) !== [] || ($data['message'] ?? null) !== null ? 422 : 200;
        $status = $status !== 200 ? $status : $feedbackStatus;
        if (request()->header('X-Inertia')) {
            $status = 200;
        }

        return Inertia::render($component, array_merge([
            'meta' => Meta::page(
                Translator::translate('checkout.title', ['step' => Translator::translate($stepKey)]),
                Translator::translate($descriptionKey),
                noindex: true,
            ),
            'checkoutCart' => $cart,
            'shipping' => $shipping,
            'regions' => ShippingService::regionLabels(),
            'shippingFeeCentavos' => $fee,
            'totalCentavos' => $cart['subtotal_centavos'] + $fee,
            'payment' => [
                'method' => $payment['method'] ?? null,
                'sender_reference' => $payment['sender_reference'] ?? null,
                'brand' => $payment['brand'] ?? null,
                'last4' => $payment['last4'] ?? null,
            ],
            'method' => $payment['method'] ?? 'card',
            'senderReference' => $payment['sender_reference'] ?? '',
            'transferAccounts' => SampleContent::transferAccounts(),
            'idempotencyKey' => $state['idempotency_key'] ?? '',
            'errors' => [],
            'message' => null,
            'deliveryEstimate' => Translator::translate('checkout.delivery_estimate'),
        ], self::camel($data)))->toResponse(request())->setStatusCode($status);
    }

    /** Feedback keys from the session (sender_reference) as page props (senderReference). */
    private static function camel(array $data): array
    {
        if (array_key_exists('sender_reference', $data)) {
            $data['senderReference'] = $data['sender_reference'];
            unset($data['sender_reference']);
        }

        return $data;
    }

    private function redirect(string $path): RedirectResponse
    {
        return redirect($path, 303);
    }
}
