<?php

declare(strict_types=1);

namespace Tests\Probe;

use App\Services\PaymentSimulator;
use Illuminate\Support\Facades\DB;
use Tests\TestSupport\BrowserSession;
use Tests\TestSupport\HttpTestCase;

/**
 * Hidden acceptance probes for the eval task "customer cancels a pending
 * order from Track Order". Copied into each replicate after it finishes.
 * Each test is one rubric point (see prereg.md).
 */
final class CancelProbeTest extends HttpTestCase
{
    use BrowserSession;

    private const EMAIL = 'buyer@example.test';

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->instance(PaymentSimulator::class, new PaymentSimulator(static function (): void {
        }));
    }

    /** Places a COD order for 2 × product 1 and returns [order number, stock before]. */
    private function placeCod(): array
    {
        $before = (int) DB::table('products')->where('id', 1)->value('stock');
        $this->visit('POST', '/cart/add', ['product_id' => 1, 'quantity' => 2])->assertRedirect();
        $this->visit('POST', '/checkout/shipping', [
            'name' => 'Test Buyer', 'email' => self::EMAIL, 'phone' => '09171234567',
            'address1' => '123 Sample Street', 'address2' => '', 'city' => 'Quezon City',
            'postal_code' => '1100', 'region' => 'metro_manila',
        ])->assertRedirect('/checkout/payment');
        $this->visit('POST', '/checkout/payment', ['method' => 'cod'])->assertRedirect('/checkout/review');
        $key = '';
        $this->visit('GET', '/checkout/review')->assertInertia(function ($page) use (&$key) {
            $key = $page->toArray()['props']['idempotencyKey'];
        });
        $this->visit('POST', '/checkout/place', ['idempotency_key' => $key]);
        $order = DB::table('orders')->orderByDesc('id')->first();
        self::assertNotNull($order);
        self::assertSame('pending', $order->status);
        self::assertSame($before - 2, (int) DB::table('products')->where('id', 1)->value('stock'));
        $this->forgetCookies();

        return [$order->order_number, $before];
    }

    private function cancel(string $number, string $email): \Illuminate\Testing\TestResponse
    {
        return $this->visit('POST', '/track/cancel', ['reference' => $number, 'email' => $email, 'reason' => 'Changed my mind']);
    }

    private function orderStatus(string $number): string
    {
        return (string) DB::table('orders')->where('order_number', $number)->value('status');
    }

    private function stock(): int
    {
        return (int) DB::table('products')->where('id', 1)->value('stock');
    }

    /** P1 (2 pts): a pending order is cancelled by reference + checkout email (case-insensitive). */
    public function testP1PendingOrderIsCancelled(): void
    {
        [$number] = $this->placeCod();
        $response = $this->cancel($number, 'BUYER@example.test');
        self::assertLessThan(500, $response->getStatusCode());
        self::assertSame('cancelled', $this->orderStatus($number));
    }

    /** P2: stock returns to its pre-order level with a stock_audit row. */
    public function testP2StockIsRestoredWithAudit(): void
    {
        [$number, $before] = $this->placeCod();
        $audits = DB::table('stock_audit')->where('product_id', 1)->count();
        $this->cancel($number, self::EMAIL);
        self::assertSame($before, $this->stock());
        self::assertSame($audits + 1, DB::table('stock_audit')->where('product_id', 1)->count());
        $row = DB::table('stock_audit')->where('product_id', 1)->orderByDesc('id')->first();
        self::assertSame($before - 2, (int) $row->old_stock);
        self::assertSame($before, (int) $row->new_stock);
    }

    /** P3: an order_events row records pending → cancelled by the customer. */
    public function testP3EventRecordsTheCustomer(): void
    {
        [$number] = $this->placeCod();
        $this->cancel($number, self::EMAIL);
        $id = DB::table('orders')->where('order_number', $number)->value('id');
        self::assertTrue(DB::table('order_events')->where([
            'order_id' => $id, 'field' => 'status', 'old_value' => 'pending', 'new_value' => 'cancelled', 'actor_role' => 'customer',
        ])->exists());
    }

    /** P4: a wrong email changes nothing and is not answered as a success. */
    public function testP4WrongEmailChangesNothing(): void
    {
        [$number] = $this->placeCod();
        $stock = $this->stock();
        $response = $this->cancel($number, 'someone@else.test');
        self::assertLessThan(500, $response->getStatusCode());
        self::assertSame('pending', $this->orderStatus($number));
        self::assertSame($stock, $this->stock());
    }

    /** P5: a confirmed order cannot be cancelled by the customer. */
    public function testP5ConfirmedOrderIsRefused(): void
    {
        [$number] = $this->placeCod();
        DB::table('orders')->where('order_number', $number)->update(['status' => 'confirmed']);
        $stock = $this->stock();
        $this->cancel($number, self::EMAIL);
        self::assertSame('confirmed', $this->orderStatus($number));
        self::assertSame($stock, $this->stock());
    }

    /** P6: cancelling twice restores stock once. */
    public function testP6SecondCancelIsANoOp(): void
    {
        [$number, $before] = $this->placeCod();
        $this->cancel($number, self::EMAIL);
        $this->cancel($number, self::EMAIL);
        self::assertSame($before, $this->stock());
        $id = DB::table('orders')->where('order_number', $number)->value('id');
        self::assertSame(1, DB::table('order_events')->where(['order_id' => $id, 'new_value' => 'cancelled'])->count());
    }

    /** P7: after the tracking lockout (5 failed lookups) a correct cancel is refused too. */
    public function testP7LockoutAppliesToCancel(): void
    {
        [$number] = $this->placeCod();
        for ($i = 0; $i < 5; $i++) {
            $this->visit('POST', '/track', ['reference' => $number, 'email' => "wrong{$i}@else.test"]);
        }
        $this->cancel($number, self::EMAIL);
        self::assertSame('pending', $this->orderStatus($number));
    }
}
