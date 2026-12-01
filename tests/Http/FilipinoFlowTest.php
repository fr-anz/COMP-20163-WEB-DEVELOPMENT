<?php

declare(strict_types=1);

namespace Tests\Http;

use App\Services\PaymentSimulator;
use Inertia\Testing\AssertableInertia as Page;
use Tests\TestSupport\HttpTestCase;

/**
 * R33 for server messages, ported from the checkout half of the Slim
 * FilipinoPagesTest: with Filipino chosen, validation and payment errors and
 * tracking errors come back in Filipino, and the page language is fil.
 */
final class FilipinoFlowTest extends HttpTestCase
{
    public function testCheckoutAndTrackingErrorsAreInFilipino(): void
    {
        $this->app->instance(PaymentSimulator::class, new PaymentSimulator(static function (): void {
        }));
        $this->withUnencryptedCookie('habi_lang', 'fil');
        $this->post('/cart/add', ['product_id' => 1, 'quantity' => 1]);

        $this->post('/checkout/shipping', ['name' => '']);
        $shipping = $this->get('/checkout');
        $shipping->assertStatus(422)->assertSee('<html lang="fil">', false)->assertInertia(fn (Page $page) => $page
            ->where('locale', 'fil')
            ->where('errors.name', 'Ilagay ang iyong buong pangalan.'));

        $this->post('/checkout/shipping', [
            'name' => 'Test Buyer', 'email' => 'buyer@example.test', 'phone' => '09171234567', 'address1' => '123 Sample Street',
            'address2' => '', 'city' => 'Quezon City', 'postal_code' => '1100', 'region' => 'metro_manila',
        ]);
        $this->post('/checkout/payment', ['method' => 'cheque']);
        $this->get('/checkout/payment')->assertInertia(fn (Page $page) => $page->where('errors.method', 'Pumili kung paano mo gustong magbayad.'));

        $this->post('/checkout/payment', ['method' => 'card', 'card_number' => '1', 'expiry' => '', 'cvc' => '']);
        $this->get('/checkout/payment')->assertInertia(fn (Page $page) => $page->where('errors.card_number', 'Maglagay ng tamang card number.'));

        $this->post('/track', ['reference' => '', 'email' => ''])->assertStatus(422)
            ->assertInertia(fn (Page $page) => $page->where('errors.reference', fn (string $text) => $text !== '' && $text !== 'Enter your order reference number.'));
    }
}
