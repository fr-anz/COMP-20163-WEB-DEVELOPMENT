<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Services\AdminActionException;
use App\Services\CustomerService;
use App\Services\OrderService;
use App\Services\PaymentProofService;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Admin orders (R22, R44, N11): filtered list; detail with items grouped by
 * weaver, the event history and the proof of payment; and the merged
 * status/payment transitions (OrderService). Reject, Cancel and Refuse
 * payment open dialogs at their own URLs (…/reject, …/cancel, …/refuse) with
 * a required reason. Every form sends the "status/payment" state it was
 * rendered for, so a stale view is refused with "review it again".
 */
final class AdminOrderController extends AdminScreen
{
    private const PROOF_TYPES = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'];

    public function __construct(
        private readonly OrderService $orders,
        private readonly PaymentProofService $proofs,
    ) {
    }

    public function index(Request $request): Response
    {
        return $this->page('orders', array_merge(
            $this->orders->listForAdmin($request->query()),
            [
                'active_nav' => 'orders',
                'statuses' => OrderService::ADMIN_STATUSES,
                'payment_statuses' => OrderService::PAYMENT_STATUSES,
                'methods' => array_keys(OrderService::PAYMENT_METHODS),
            ]
        ));
    }

    public function show(Request $request, string $number): Response
    {
        return $this->renderOrder($number, null);
    }

    public function cancelForm(Request $request, string $number): Response
    {
        return $this->renderOrder($number, 'cancel');
    }

    public function rejectForm(Request $request, string $number): Response
    {
        return $this->renderOrder($number, 'reject');
    }

    public function refuseForm(Request $request, string $number): Response
    {
        return $this->renderOrder($number, 'refuse');
    }

    public function updateStatus(Request $request, string $number): Response
    {
        $body = self::body($request);
        $target = is_string($body['status'] ?? null) ? $body['status'] : '';

        return $this->act($request, $number, null, function (
            string $number,
            ?string $expected
        ) use (
            $target
        ): string {
            $this->orders->advanceStatus($number, $target, $this->adminId(), $expected);

            return sprintf('Order %s is now %s.', $number, $target);
        });
    }

    public function reject(Request $request, string $number): Response
    {
        $reason = self::reason($request);

        return $this->act($request, $number, 'reject', function (
            string $number,
            ?string $expected
        ) use (
            $reason
        ): string {
            $this->orders->reject($number, $this->adminId(), $reason, $expected);

            return sprintf('Order %s was rejected and its stock restored. See the stock audit.', $number);
        });
    }

    public function cancel(Request $request, string $number): Response
    {
        $reason = self::reason($request);

        return $this->act($request, $number, 'cancel', function (
            string $number,
            ?string $expected
        ) use (
            $reason
        ): string {
            $this->orders->cancel($number, $this->adminId(), $reason, $expected);

            return sprintf('Order %s was cancelled and its stock restored. See the stock audit.', $number);
        });
    }

    /** Payment transitions: action accept | refuse (reason) | cod_paid. */
    public function payment(Request $request, string $number): Response
    {
        $action = self::body($request)['action'] ?? '';
        $reason = self::reason($request);
        $admin = $this->adminId();

        return $this->act(
            $request,
            $number,
            $action === 'refuse' ? 'refuse' : null,
            function (string $number, ?string $expected) use ($action, $reason, $admin): string {
                switch ($action) {
                    case 'accept':
                        $this->orders->acceptPayment($number, $admin, $expected);

                        return sprintf('Payment for order %s was accepted. It can now be confirmed.', $number);
                    case 'refuse':
                        $this->orders->refusePayment($number, $admin, $reason, $expected);

                        return sprintf(
                            'Payment for order %s was refused. Reject the order if it will not be paid.',
                            $number
                        );
                    case 'cod_paid':
                        $this->orders->markCodPaid($number, $admin, $expected);

                        return sprintf('Order %s is marked paid.', $number);
                    default:
                        throw new AdminActionException('Choose a payment action.');
                }
            }
        );
    }

    /**
     * Streams an order's proof of payment to a signed-in administrator only
     * (N11; the AdminAuth middleware guards the path). Unknown orders, orders
     * without a proof and missing files are 404.
     */
    public function proof(Request $request, string $number): Response
    {
        $order = $this->orders->findByNumber($number);
        $proof = $order === null ? null : $this->orders->proofFor((int) $order['id']);
        $path = $proof === null ? null : $this->proofs->locate($proof['path']);
        $type = $path === null ? null : (self::PROOF_TYPES[pathinfo($path, PATHINFO_EXTENSION)] ?? null);
        abort_if($path === null || $type === null, 404);

        return response()->file($path, [
            'Content-Type' => $type,
            'Content-Disposition' => 'inline',
            'Cache-Control' => 'no-store, private',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; sandbox",
            'X-Robots-Tag' => 'noindex, nofollow',
        ]);
    }

    /**
     * Runs one transition; a reason error reopens its dialog with the
     * message, any other refusal is flashed on the detail page.
     *
     * @param callable(string, ?string): string $work returns the success message
     */
    private function act(Request $request, string $number, ?string $dialog, callable $work): Response
    {
        $expected = self::body($request)['expected'] ?? null;
        $detail = '/admin/orders/' . rawurlencode($number);
        try {
            $this->flash('success', $work($number, is_string($expected) ? $expected : null));
        } catch (AdminActionException $failure) {
            if ($failure->field === 'reason' && $dialog !== null) {
                $this->feedback('order-' . $dialog, ['reason' => self::reason($request)], [
                    'reason' => $failure->getMessage(),
                ]);

                return $this->redirect($detail . '/' . $dialog);
            }
            $this->flash('error', $failure->getMessage());
        }

        return $this->redirect($detail);
    }

    private function renderOrder(string $number, ?string $dialog): Response
    {
        $order = $this->orders->findByNumber($number);
        abort_if($order === null, 404);
        $status = (string) $order['status'];
        $payment = (string) $order['payment_status'];
        $method = (string) $order['payment_method'];
        $open = !in_array($status, ['rejected', 'cancelled'], true);
        $actions = [
            'confirm' => $status === 'pending' && ($method === 'cod' || $payment === 'paid'),
            'reject' => $status === 'pending',
            'next' => $status === 'pending' ? null : (OrderService::NEXT_STATUS[$status] ?? null),
            'cancel' => in_array($status, OrderService::CANCELLABLE, true),
            'review_payment' => $open && $method === 'transfer' && $payment === 'for_verification',
            'cod_paid' => $method === 'cod' && $payment === 'unpaid'
                && in_array($status, OrderService::COD_PAYABLE, true),
        ];
        $allowed = [
            'cancel' => $actions['cancel'], 'reject' => $actions['reject'], 'refuse' => $actions['review_payment'],
        ];
        $dialog = $dialog !== null && ($allowed[$dialog] ?? false) ? $dialog : null;
        $feedback = $dialog === null ? null : $this->takeFeedback('order-' . $dialog);

        $groups = [];
        foreach ($order['items'] as $item) {
            $key = (string) ($item['weaver_id'] ?? 'none');
            $groups[$key] ??= [
                'weaver' => (string) ($item['weaver_name_snapshot'] ?? ''), 'items' => [], 'subtotal' => 0,
            ];
            $groups[$key]['items'][] = $item;
            $groups[$key]['subtotal'] += (int) $item['line_total_centavos'];
        }

        return $this->page('order', [
            'active_nav' => 'orders',
            'order' => $order,
            'groups' => array_values($groups),
            'events' => $this->orders->events((int) $order['id']),
            'proof' => $this->orders->proofFor((int) $order['id']),
            'actions' => $actions,
            'expected' => OrderService::stateToken($order),
            'customer_key' => CustomerService::key((string) $order['customer_email']),
            'dialog' => $dialog,
            'reason' => (string) ($feedback['values']['reason'] ?? ''),
            'errors' => $feedback['errors'] ?? [],
            'max_reason' => OrderService::MAX_REASON_LENGTH,
        ]);
    }

    private static function reason(Request $request): string
    {
        $reason = self::body($request)['reason'] ?? '';

        return is_string($reason) ? mb_substr($reason, 0, OrderService::MAX_REASON_LENGTH * 2) : '';
    }

}
