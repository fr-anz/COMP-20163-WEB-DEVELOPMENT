<?php

declare(strict_types=1);

namespace Tests\Http;

use App\Mail\OrderPlaced;
use App\Mail\OrderUpdated;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Page;
use Tests\TestSupport\BrowserSession;
use Tests\TestSupport\HttpTestCase;

/**
 * Customer emails (QA 1): a confirmation when an order is placed, in the
 * language it was placed in, and an update each time staff change its
 * status or payment, sent only after the change is saved.
 */
final class OrderEmailTest extends HttpTestCase
{
    use BrowserSession;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
    }

    private function placeCodOrder(): string
    {
        $this->visit('POST', '/cart/add', ['product_id' => 1, 'quantity' => 1])->assertRedirect();
        $this->visit('POST', '/checkout/shipping', [
            'name' => 'Test Buyer', 'email' => 'buyer@example.test', 'phone' => '09171234567',
            'address1' => '123 Sample Street', 'address2' => '', 'city' => 'Quezon City',
            'postal_code' => '1100', 'region' => 'metro_manila',
        ])->assertRedirect('/checkout/payment');
        $this->visit('POST', '/checkout/payment', ['method' => 'cod'])->assertRedirect('/checkout/review');
        $key = '';
        $this->visit('GET', '/checkout/review')->assertInertia(function (Page $page) use (&$key) {
            $key = $page->toArray()['props']['idempotencyKey'];
        });
        $this->visit('POST', '/checkout/place', ['idempotency_key' => $key]);
        $this->visit('POST', '/checkout/place', ['idempotency_key' => $key]);

        return (string) DB::table('orders')->orderByDesc('id')->value('order_number');
    }

    private function signInAdmin(): void
    {
        $this->forgetCookies();
        $this->withSession(['admin_id' => 1, 'admin_email' => 'admin@example.test']);
    }

    public function testPlacingAnOrderSendsOneConfirmation(): void
    {
        $number = $this->placeCodOrder();

        Mail::assertSent(OrderPlaced::class, 1);
        Mail::assertSent(OrderPlaced::class, fn (OrderPlaced $mail) => $mail->hasTo('buyer@example.test')
            && $mail->order['order_number'] === $number
            && $mail->locale === 'en');
        Mail::assertNotSent(OrderUpdated::class);
    }

    public function testFilipinoOrdersGetFilipinoEmails(): void
    {
        $this->visit('POST', '/lang', ['lang' => 'fil', 'return' => '/'])->assertRedirect();
        $number = $this->placeCodOrder();
        self::assertSame('fil', DB::table('orders')->where('order_number', $number)->value('locale'));

        $this->signInAdmin();
        $this->post('/admin/orders/' . $number . '/status', ['status' => 'confirmed', 'expected' => 'pending/unpaid']);

        Mail::assertSent(OrderPlaced::class, fn (OrderPlaced $mail) => $mail->locale === 'fil');
        Mail::assertSent(OrderUpdated::class, fn (OrderUpdated $mail) => $mail->locale === 'fil');
    }

    public function testEachStatusChangeSendsAnUpdate(): void
    {
        $number = $this->placeCodOrder();
        $this->signInAdmin();
        $base = '/admin/orders/' . $number;

        $this->post($base . '/status', ['status' => 'confirmed', 'expected' => 'pending/unpaid']);
        $this->post($base . '/status', ['status' => 'packed', 'expected' => 'confirmed/unpaid']);
        $this->post($base . '/status', ['status' => 'shipped', 'expected' => 'packed/unpaid']);

        Mail::assertSent(OrderUpdated::class, 3);
        Mail::assertSent(OrderUpdated::class, fn (OrderUpdated $mail) => $mail->hasTo('buyer@example.test')
            && $mail->field === 'status' && $mail->value === 'shipped'
            && $mail->order['order_number'] === $number);
    }

    public function testRejectingSendsTheReasonAndAStaleChangeSendsNothing(): void
    {
        $number = $this->placeCodOrder();
        $this->signInAdmin();

        $this->post('/admin/orders/' . $number . '/status', ['status' => 'confirmed', 'expected' => 'packed/unpaid']);
        Mail::assertNotSent(OrderUpdated::class);

        $this->post('/admin/orders/' . $number . '/reject', ['reason' => 'Out of delivery area', 'expected' => 'pending/unpaid']);
        Mail::assertSent(OrderUpdated::class, fn (OrderUpdated $mail) => $mail->value === 'rejected'
            && $mail->note === 'Out of delivery area');
        Mail::assertSent(OrderUpdated::class, 1);
    }

    public function testTheEmailsRender(): void
    {
        $number = $this->placeCodOrder();
        $order = (array) DB::table('orders')->where('order_number', $number)->first();
        $order['items'] = DB::table('order_items')->where('order_id', $order['id'])->get()->map(fn ($row) => (array) $row)->all();

        $placed = (new OrderPlaced($order))->locale('fil');
        $placed->assertHasSubject(__('mail.placed.subject', ['number' => $number], 'fil'));
        $placed->assertSeeInHtml($number);
        $placed->assertSeeInHtml('Lakapati Buslo');
        $placed->assertSeeInHtml(url('/track'));

        $updated = new OrderUpdated(['status' => 'rejected'] + $order, 'status', 'rejected', 'Out of delivery area');
        $updated->assertSeeInHtml('accept your order');
        $updated->assertSeeInHtml('Out of delivery area');
        $updated->assertSeeInHtml($number);
        $updated->assertDontSeeInHtml('Lakapati Buslo');
        $updated->assertDontSeeInHtml(url('/track'));

        $shipped = new OrderUpdated(['status' => 'shipped'] + $order, 'status', 'shipped');
        $shipped->assertSeeInHtml('Lakapati Buslo');
        $shipped->assertSeeInHtml(url('/track'));
    }
}
