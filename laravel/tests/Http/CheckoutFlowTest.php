<?php

declare(strict_types=1);

namespace Tests\Http;

use App\Services\PaymentSimulator;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Page;
use Tests\TestSupport\BrowserSession;
use Tests\TestSupport\HttpTestCase;

/**
 * Cart and checkout v2 through HTTP (R7–R16), ported from the Slim
 * CheckoutFlowTest and CheckoutV2FlowTest: no step can be skipped, card data
 * is never kept, a changed bag revokes approval, Place is idempotent, and
 * COD / transfer / card each place the right order.
 */
final class CheckoutFlowTest extends HttpTestCase
{
    use BrowserSession;

    private string $dataDir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dataDir = sys_get_temp_dir() . '/habi-flow-' . getmypid() . '-' . uniqid();
        config(['habi.data_dir' => $this->dataDir]);
        $this->app->instance(PaymentSimulator::class, new PaymentSimulator(static function (): void {
        }));
    }

    protected function tearDown(): void
    {
        foreach ([$this->dataDir . '/proofs/tmp', $this->dataDir . '/proofs', $this->dataDir] as $directory) {
            foreach (glob($directory . '/*.*') ?: [] as $file) {
                @unlink($file);
            }
            @rmdir($directory);
        }
        parent::tearDown();
    }

    private function shipping(): array
    {
        return [
            'name' => 'Test Buyer', 'email' => 'buyer@example.test', 'phone' => '09171234567',
            'address1' => '123 Sample Street', 'address2' => '', 'city' => 'Quezon City',
            'postal_code' => '1100', 'region' => 'metro_manila',
        ];
    }

    private function orders(): int
    {
        return (int) DB::table('orders')->count();
    }

    private function add(int $productId, int $quantity = 1): void
    {
        $this->visit('POST', '/cart/add', ['product_id' => $productId, 'quantity' => $quantity])->assertRedirect();
    }

    private function approveCard(): void
    {
        $this->add(1);
        $this->visit('POST', '/checkout/shipping', $this->shipping())->assertRedirect('/checkout/payment');
        $this->visit('POST', '/checkout/payment', [
            'method' => 'card',
            'card_number' => '4242 4242 4242 4242',
            'expiry' => (new \DateTimeImmutable('+1 year'))->format('m/y'),
            'cvc' => '123',
        ])->assertRedirect('/checkout/review');
    }

    private function reviewKey(): string
    {
        $key = '';
        $this->visit('GET', '/checkout/review')->assertOk()->assertInertia(function (Page $page) use (&$key) {
            $key = $page->toArray()['props']['idempotencyKey'];
        });

        return $key;
    }

    private function image(): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('r.png', (string) file_get_contents(habi_repo_root() . '/tests/Fixtures/images/tiny.png'));
    }

    public function testCartAddShowsToastAndBagInSharedProps(): void
    {
        $this->visit('POST', '/cart/add', ['product_id' => 1, 'quantity' => 2], ['Referer' => url('/products')])
            ->assertRedirect(url('/products'));
        $this->visit('GET', '/products')->assertInertia(fn (Page $page) => $page
            ->where('cart.count', 2)
            ->where('cart.lines.0.product_id', 1)
            ->where('toast.error', false)
            ->where('toast.text', fn (string $text) => str_contains($text, 'Sinag Tote')));

        $this->visit('POST', '/cart/add', ['product_id' => 999, 'quantity' => 1]);
        $this->visit('GET', '/cart')->assertInertia(fn (Page $page) => $page
            ->component('Cart')
            ->where('toast.error', true));

        $this->visit('POST', '/cart/update', ['product_id' => 1, 'quantity' => 0]);
        $this->visit('GET', '/cart')->assertInertia(fn (Page $page) => $page->where('cart.count', 0));
    }

    public function testReviewAndPlaceCannotBypassShippingOrPayment(): void
    {
        $this->add(1);
        $this->visit('GET', '/checkout/review')->assertRedirect('/checkout');
        $this->visit('POST', '/checkout/shipping', $this->shipping())->assertRedirect('/checkout/payment');
        $this->visit('GET', '/checkout/review')->assertRedirect('/checkout/payment');
        $this->visit('POST', '/checkout/place', ['idempotency_key' => 'unissued-key'])->assertRedirect('/checkout/review');
        self::assertSame(0, $this->orders());
    }

    public function testShippingErrorsComeBackOnTheShippingStep(): void
    {
        $this->add(1);
        $this->visit('POST', '/checkout/shipping', ['region' => 'nowhere'] + $this->shipping())->assertRedirect('/checkout');
        $this->visit('POST', '/checkout/shipping', ['region' => 'nowhere'] + $this->shipping());
        $this->visit('GET', '/checkout')->assertStatus(422)->assertInertia(fn (Page $page) => $page
            ->component('CheckoutShipping')
            ->has('errors.region')
            ->where('shipping.name', 'Test Buyer'));
    }

    public function testInvalidCardRetainsShippingAndCartWithoutPersistingCardData(): void
    {
        $this->add(1);
        $this->visit('POST', '/checkout/shipping', $this->shipping());
        $this->visit('POST', '/checkout/payment', [
            'method' => 'card', 'card_number' => '4242424242424241', 'expiry' => '01/20', 'cvc' => '8473',
        ])->assertRedirect('/checkout/payment');

        $persisted = serialize(session()->all());
        foreach (['4242424242424241', '01/20', '8473'] as $sensitive) {
            self::assertStringNotContainsString($sensitive, $persisted);
        }
        self::assertSame($this->shipping(), session('checkout')['shipping']);
        self::assertSame(0, $this->orders());
        $this->visit('GET', '/checkout/payment')->assertInertia(fn (Page $page) => $page
            ->component('CheckoutPayment')
            ->has('errors.card_number')
            ->where('method', 'card')
            ->where('checkoutCart.count', 1));
    }

    public function testCartMutationRevokesApprovalButPreservesShipping(): void
    {
        $this->approveCard();
        $oldKey = $this->reviewKey();
        $this->visit('POST', '/cart/update', ['product_id' => 1, 'quantity' => 2]);
        $this->visit('GET', '/checkout/review')->assertRedirect('/checkout/payment');
        self::assertSame($this->shipping(), session('checkout')['shipping']);
        $this->visit('POST', '/checkout/place', ['idempotency_key' => $oldKey])->assertRedirect('/checkout/review');
        self::assertSame(0, $this->orders());
    }

    public function testCommittedRetryDoesNotConsumeANewCartAndOtherSessionCannotReadOrder(): void
    {
        $this->approveCard();
        $key = $this->reviewKey();
        $placed = $this->visit('POST', '/checkout/place', ['idempotency_key' => $key]);
        $location = (string) $placed->headers->get('Location');
        self::assertMatchesRegularExpression('#/order/H-#', $location);

        $this->add(2);
        self::assertSame($location, $this->visit('POST', '/checkout/place', ['idempotency_key' => $key])->headers->get('Location'));
        self::assertSame(1, $this->orders());
        $path = (string) parse_url($location, PHP_URL_PATH);
        $this->visit('GET', $path)->assertOk()->assertInertia(fn (Page $page) => $page
            ->component('Order')
            ->where('order.payment_method', 'card')
            ->where('order.payment_status', 'paid'));

        $this->forgetCookies();
        $this->flushSession();
        $this->visit('GET', $path)->assertNotFound()->assertDontSee('Test Buyer');
    }

    public function testCashOnDeliveryPlacesAPendingUnpaidOrder(): void
    {
        $this->add(1);
        $this->visit('POST', '/checkout/shipping', $this->shipping());
        $this->visit('POST', '/checkout/payment', ['method' => 'cod'])->assertRedirect('/checkout/review');
        $this->visit('GET', '/checkout/review')->assertInertia(fn (Page $page) => $page->where('payment.method', 'cod'));
        $this->visit('POST', '/checkout/place', ['idempotency_key' => $this->reviewKey()]);

        $order = (array) DB::table('orders')->first(['status', 'payment_method', 'payment_status']);
        self::assertSame(['status' => 'pending', 'payment_method' => 'cod', 'payment_status' => 'unpaid'], $order);
    }

    public function testBadProofOrMissingReferenceStaysOnPaymentWithErrorsAndNoOrder(): void
    {
        $this->add(1);
        $this->visit('POST', '/checkout/shipping', $this->shipping());
        $this->visit('POST', '/checkout/payment', [
            'method' => 'transfer', 'sender_reference' => 'GC-1234',
            'proof' => UploadedFile::fake()->createWithContent('receipt.png', '<?php echo 1;'),
        ])->assertRedirect('/checkout/payment');
        $this->visit('GET', '/checkout/payment')->assertStatus(422)->assertInertia(fn (Page $page) => $page
            ->where('errors.proof', 'Upload a JPG, PNG or WebP image.')
            ->where('senderReference', 'GC-1234')
            ->where('method', 'transfer'));

        $this->visit('POST', '/checkout/payment', ['method' => 'transfer', 'sender_reference' => ' ', 'proof' => $this->image()]);
        $this->visit('GET', '/checkout/payment')->assertInertia(fn (Page $page) => $page
            ->where('errors.sender_reference', 'Enter the reference number from your transfer receipt.'));
        self::assertSame([], glob($this->dataDir . '/proofs/tmp/*') ?: [], 'Refused attempts keep no file.');
        self::assertSame(0, $this->orders());
        $this->visit('GET', '/checkout/review')->assertRedirect('/checkout/payment');
    }

    public function testTransferPlacesAForVerificationOrderWithItsProof(): void
    {
        $this->add(1);
        $this->visit('POST', '/checkout/shipping', $this->shipping());
        $this->visit('POST', '/checkout/payment', ['method' => 'transfer', 'sender_reference' => 'GC-778812', 'proof' => $this->image()])
            ->assertRedirect('/checkout/review');
        $this->visit('POST', '/checkout/place', ['idempotency_key' => $this->reviewKey()]);

        $order = DB::selectOne(
            'SELECT o.payment_method, o.payment_status, p.path, p.sender_reference
             FROM orders o JOIN payment_proofs p ON p.order_id = o.id'
        );
        self::assertSame(['transfer', 'for_verification', 'GC-778812'], [$order->payment_method, $order->payment_status, $order->sender_reference]);
        self::assertFileExists($this->dataDir . '/proofs/' . $order->path);
        self::assertSame([], glob($this->dataDir . '/proofs/tmp/*') ?: []);
    }

    public function testChangingTheMethodRevokesTheKeyAndReleasesTheStagedProof(): void
    {
        $this->add(1);
        $this->visit('POST', '/checkout/shipping', $this->shipping());
        $this->visit('POST', '/checkout/payment', ['method' => 'transfer', 'sender_reference' => 'BDO-1', 'proof' => $this->image()]);
        $key = $this->reviewKey();
        self::assertCount(1, glob($this->dataDir . '/proofs/tmp/*') ?: []);

        $this->visit('POST', '/checkout/payment', ['method' => 'cod']);
        self::assertArrayNotHasKey('idempotency_key', session('checkout'));
        self::assertSame([], glob($this->dataDir . '/proofs/tmp/*') ?: []);
        $this->visit('POST', '/checkout/place', ['idempotency_key' => $key])->assertRedirect('/checkout/review');
        self::assertSame(0, $this->orders());

        $this->visit('POST', '/checkout/payment', ['method' => 'cheque'])->assertRedirect('/checkout/payment');
        $this->visit('GET', '/checkout/payment')->assertInertia(fn (Page $page) => $page
            ->where('errors.method', 'Choose how you would like to pay.'));
    }

    public function testTrackingFindsTheOrderWithReferenceAndEmail(): void
    {
        $this->approveCard();
        $this->visit('POST', '/checkout/place', ['idempotency_key' => $this->reviewKey()]);
        $number = (string) DB::table('orders')->value('order_number');

        $this->visit('POST', '/track', ['reference' => $number, 'email' => 'BUYER@example.test'])->assertOk()
            ->assertInertia(fn (Page $page) => $page
                ->component('Track')
                ->where('order.order_number', $number)
                ->where('order.events.0.time_label', fn ($label) => is_string($label) && $label !== ''));
        $this->visit('POST', '/track', ['reference' => $number, 'email' => 'someone@else.test'])->assertNotFound()
            ->assertInertia(fn (Page $page) => $page->where('order', null));
        $this->visit('POST', '/track', ['reference' => '', 'email' => ''])->assertStatus(422);
        $this->visit('POST', '/track', ['reference' => '', 'email' => ''], ['X-Inertia' => 'true'])->assertOk();
    }
}
