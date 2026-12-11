<?php

declare(strict_types=1);

namespace Tests\Http;

use App\Services\AuthService;
use App\Services\CustomerService;
use App\Services\OrderService;
use App\Services\PaymentProofService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Page;
use PDO;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestSupport\HttpTestCase;
use Tests\TestSupport\WeaverFixtures;

/**
 * Admin screens through HTTP: every route needs an administrator, proofs
 * are served safely, transitions use the state token, generated passwords
 * show once, and every screen renders.
 */
final class AdminRoutesTest extends HttpTestCase
{
    use WeaverFixtures;

    private int $adminId;
    private int $weaver;
    private int $product;
    private string $dataDir;
    private OrderService $orders;

    protected function database(): PDO
    {
        $pdo = DB::connection()->getPdo();
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

        return $pdo;
    }

    protected function setUp(): void
    {
        parent::setUp();
        $this->adminId = (int) DB::table('admins')->value('id');
        $this->weaver = $this->insertWeaver('lita', 'lita-password');
        $this->product = $this->insertWeaverProduct($this->weaver, 'LITA-BAG', 5);
        $this->dataDir = sys_get_temp_dir() . '/habi-admin-routes-' . getmypid() . '-' . uniqid();
        config(['habi.data_dir' => $this->dataDir]);
        $this->orders = new OrderService($this->database(), new PaymentProofService($this->dataDir . '/proofs'));
    }

    protected function tearDown(): void
    {
        foreach (['/proofs/tmp', '/proofs', '/uploads', '/models'] as $directory) {
            foreach (glob($this->dataDir . $directory . '/*') ?: [] as $file) {
                if (is_file($file)) {
                    @unlink($file);
                }
            }
            @rmdir($this->dataDir . $directory);
        }
        @rmdir($this->dataDir);
        parent::tearDown();
    }

    private function signIn(): void
    {
        $this->withSession(['admin_id' => $this->adminId, 'admin_email' => 'admin@example.test']);
    }

    /** @return array<string, mixed> */
    private function place(string $method, string $key): array
    {
        $payment = ['method' => $method];
        if ($method === 'transfer') {
            $name = bin2hex(random_bytes(16)) . '.png';
            @mkdir($this->dataDir . '/proofs/tmp', 0770, true);
            copy(base_path() . '/tests/Fixtures/images/tiny.png', $this->dataDir . '/proofs/tmp/' . $name);
            $payment += ['proof' => $name, 'sender_reference' => 'GCASH-123'];
        }

        return $this->orders->placeOrder(
            [['product_id' => $this->product, 'quantity' => 1, 'price_centavos' => 150000]],
            [
                'name' => 'Maria Clara', 'email' => 'maria@example.com', 'phone' => '+63 917 123 4567',
                'address1' => '12 Katipunan Ave', 'address2' => '', 'city' => 'Quezon City',
                'postal_code' => '1108', 'region' => 'metro_manila',
            ],
            $payment,
            $key
        );
    }

    private function stock(): int
    {
        return (int) DB::table('products')->where('id', $this->product)->value('stock');
    }

    /** @return array<string, int> */
    private function snapshot(): array
    {
        $counts = [];
        foreach (['orders', 'order_events', 'stock_audit', 'weavers', 'categories', 'journal_articles'] as $table) {
            $counts[$table] = DB::table($table)->count();
        }
        $counts['active'] = DB::table('products')->where('listing_status', 'active')->count();

        return $counts;
    }

    /** @return list<string> "METHOD /uri" for every admin route except sign-in */
    private static function adminRoutes(): array
    {
        $routes = [];
        foreach (Route::getRoutes() as $route) {
            if (!str_starts_with($route->uri(), 'admin') || $route->uri() === 'admin/login') {
                continue;
            }
            foreach (array_diff($route->methods(), ['HEAD']) as $method) {
                $routes[] = $method . ' /' . $route->uri();
            }
        }
        sort($routes);

        return $routes;
    }

    public function testEveryAdminRouteNeedsAnAdministratorAndChangesNothingOtherwise(): void
    {
        $routes = self::adminRoutes();
        self::assertCount(56, $routes, 'A new admin route must be added here and tested.');
        $before = $this->snapshot();

        foreach ([[], ['weaver_id' => $this->weaver, 'weaver_email' => 'lita@weavers.test']] as $session) {
            foreach ($routes as $route) {
                [$method, $uri] = explode(' ', $route, 2);
                $path = strtr($uri, ['{number}' => 'H-20261120-0001', '{id}' => '1', '{key}' => str_repeat('a', 64)]);
                $this->flushSession();
                $this->withSession($session);
                $response = $this->call($method, $path, ['reason' => 'x', 'action' => 'accept', 'name' => 'X']);
                self::assertSame(303, $response->getStatusCode(), $route);
                self::assertStringEndsWith('/admin/login', (string) $response->headers->get('Location'), $route);
            }
        }
        self::assertSame($before, $this->snapshot());
    }

    public function testSignInWithTheSeededAdministratorAndLockout(): void
    {
        $this->post('/admin/login', ['email' => 'admin@example.test', 'password' => 'wrong'])->assertRedirect('/admin/login');
        $this->get('/admin/login')->assertOk()->assertInertia(fn (Page $page) => $page
            ->component('Admin/Login')
            ->where('message', 'Invalid email or password.')
            ->where('email', 'admin@example.test'));

        $this->post('/admin/login', ['email' => 'admin@example.test', 'password' => 'habi-demo-password'])->assertRedirect('/admin');
        $this->get('/admin')->assertOk()->assertInertia(fn (Page $page) => $page->component('Admin/Dashboard')->has('summary')->has('metrics'));

        $this->post('/admin/logout')->assertRedirect('/admin/login');
        $this->get('/admin')->assertRedirect('/admin/login');
        for ($i = 0; $i < 5; $i++) {
            $this->post('/admin/login', ['email' => 'admin@example.test', 'password' => 'wrong']);
        }
        $this->get('/admin/login')->assertOk();
    }

    public function testProofIsStreamedOnlyToAdminsWithSafeHeaders(): void
    {
        $order = $this->place('transfer', 'proof-1');
        $path = '/admin/orders/' . $order['order_number'] . '/proof';
        $bytes = (string) file_get_contents(base_path() . '/tests/Fixtures/images/tiny.png');

        $this->get($path)->assertStatus(303);
        $this->withSession(['weaver_id' => $this->weaver])->get($path)->assertStatus(303);

        $this->signIn();
        $response = $this->get($path);
        $response->assertOk();
        self::assertSame('image/png', $response->headers->get('Content-Type'));
        self::assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
        self::assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
        self::assertSame($bytes, (string) file_get_contents($response->baseResponse->getFile()->getPathname()));

        $cod = $this->place('cod', 'proof-2');
        $this->get('/admin/orders/' . $cod['order_number'] . '/proof')->assertNotFound();
        $this->get('/admin/orders/H-29991231-9999/proof')->assertNotFound();
        unlink($this->dataDir . '/proofs/' . DB::table('payment_proofs')->value('path'));
        $this->get($path)->assertNotFound();
    }

    public function testTheOrderDetailShowsProofGroupsAndOnlyAllowedActions(): void
    {
        $order = $this->place('transfer', 'detail-1');
        $this->signIn();

        $this->get('/admin/orders/' . $order['order_number'])->assertOk()->assertInertia(fn (Page $page) => $page
            ->component('Admin/Order')
            ->where('proof.sender_reference', 'GCASH-123')
            ->where('groups.0.weaver', 'Lita Weaver')
            ->where('actions.review_payment', true)
            ->where('actions.reject', true)
            ->where('actions.confirm', false)
            ->where('order.payment_status', 'for_verification')
            ->where('expected', 'pending/for_verification'));
    }

    public function testRejectNeedsAReasonThenRestoresStock(): void
    {
        $order = $this->place('cod', 'reject-1');
        $number = (string) $order['order_number'];
        $this->signIn();

        $this->post('/admin/orders/' . $number . '/reject', ['reason' => ' ', 'expected' => 'pending/unpaid'])
            ->assertRedirect('/admin/orders/' . $number . '/reject');
        $this->get('/admin/orders/' . $number . '/reject')->assertOk()->assertInertia(fn (Page $page) => $page
            ->where('dialog', 'reject')
            ->where('errors.reason', fn (string $message) => str_contains($message, 'Enter a reason')));
        self::assertSame(4, $this->stock());

        $this->post('/admin/orders/' . $number . '/reject', ['reason' => 'Out of delivery area', 'expected' => 'pending/unpaid'])
            ->assertRedirect('/admin/orders/' . $number);
        self::assertSame(5, $this->stock());
        $this->get('/admin/orders/' . $number)->assertInertia(fn (Page $page) => $page
            ->where('order.status', 'rejected')
            ->where('order.rejection_reason', 'Out of delivery area'));
    }

    public function testAStalePaymentFormChangesNothing(): void
    {
        $order = $this->place('transfer', 'stale-1');
        $number = (string) $order['order_number'];
        $this->signIn();
        $events = DB::table('order_events')->count();

        $payment = '/admin/orders/' . $number . '/payment';
        $this->post($payment, ['action' => 'accept', 'expected' => 'pending/paid']);
        self::assertSame('for_verification', $this->orders->findByNumber($number)['payment_status']);
        self::assertSame($events, DB::table('order_events')->count());
        $this->get('/admin/orders/' . $number)->assertInertia(fn (Page $page) => $page
            ->where('flash.message', fn (string $message) => str_contains($message, 'Review it again')));

        $this->post($payment, ['action' => 'accept', 'expected' => 'pending/for_verification']);
        self::assertSame('paid', $this->orders->findByNumber($number)['payment_status']);
    }

    public function testCreatingAWeaverShowsAGeneratedPasswordOnceAndItSignsIn(): void
    {
        $this->signIn();
        $this->post('/admin/weavers', ['email' => 'ana@weavers.test', 'display_name' => 'Ana', 'password' => '', 'story' => 'Plain story.'])
            ->assertRedirect('/admin/weavers');

        $message = '';
        $this->get('/admin/weavers')->assertInertia(function (Page $page) use (&$message) {
            $message = (string) ($page->toArray()['props']['flash']['message'] ?? '');
        });
        self::assertSame(1, preg_match('/temporary password ([A-Za-z0-9]{16})/', $message, $match));
        self::assertSame(AuthService::STATUS_OK, (new AuthService($this->database()))->attemptWeaver('ana@weavers.test', $match[1], '10.0.0.1')['status']);
        self::assertStringNotContainsString($match[1], $this->get('/admin/weavers')->getContent());
    }

    public function testRejectedWeaverFormNeverKeepsThePassword(): void
    {
        $this->signIn();
        $this->post('/admin/weavers', ['email' => 'bad', 'display_name' => 'Ana', 'password' => 'secret-password-1', 'story' => '<b>x</b>']);
        $form = $this->get('/admin/weavers/new');

        $form->assertOk();
        self::assertStringNotContainsString('secret-password-1', $form->getContent());
        self::assertStringNotContainsString('secret-password-1', serialize(session()->all()));
        $form->assertInertia(fn (Page $page) => $page->where('errors.story', fn (string $message) => str_contains($message, 'HTML tags are not allowed')));
    }

    public function testApprovingAPendingListingMakesItActive(): void
    {
        $pending = $this->insertWeaverProduct($this->weaver, 'LITA-NEW', 2, 'pending_review');
        $this->signIn();

        $this->get('/admin/products?stock=pending')->assertInertia(fn (Page $page) => $page
            ->where('products', fn ($products) => collect($products)->contains(fn ($p) => $p['sku'] === 'LITA-NEW' && $p['listing_status'] === 'pending_review')));
        $this->post('/admin/products/' . $pending . '/approve');

        self::assertSame('active', DB::table('products')->where('id', $pending)->value('listing_status'));
    }

    public function testStoredTextNeverBreaksOutOfThePageData(): void
    {
        DB::insert(
            "INSERT INTO orders (order_number, status, payment_method, payment_status, customer_name, customer_email,
                 shipping_region, created_at, updated_at)
             VALUES ('H-20261120-0009', 'pending', 'cod', 'unpaid', '<script>x()</script>', 'x@example.test',
                 'luzon', datetime('now'), datetime('now'))"
        );
        $this->signIn();

        $html = $this->get('/admin/customers')->getContent();

        self::assertStringNotContainsString('<script>x()</script>', $html);
    }

    /** @return array<string, array{string}> */
    public static function screens(): array
    {
        return [
            'dashboard' => ['/admin'], 'audit' => ['/admin/audit'], 'products' => ['/admin/products'],
            'product new' => ['/admin/products/new'], 'product edit' => ['/admin/products/{product}/edit'],
            'archive' => ['/admin/products/{product}/archive'], 'delete product' => ['/admin/products/{product}/delete'],
            'inventory' => ['/admin/inventory'],
            'adjust' => ['/admin/inventory/{product}/adjust'], 'review' => ['/admin/inventory/{product}/review?change=2&reason=Restock+received'],
            'orders' => ['/admin/orders'],
            'weavers' => ['/admin/weavers'], 'weaver new' => ['/admin/weavers/new'],
            'weaver edit' => ['/admin/weavers/{weaver}/edit'], 'password' => ['/admin/weavers/{weaver}/password'],
            'deactivate weaver' => ['/admin/weavers/{weaver}/deactivate'], 'categories' => ['/admin/categories'],
            'category new' => ['/admin/categories/new'], 'category edit' => ['/admin/categories/1/edit'],
            'customers' => ['/admin/customers'], 'customer' => ['/admin/customers/{customer}'],
            'journal' => ['/admin/journal'], 'article new' => ['/admin/journal/new'],
            'article edit' => ['/admin/journal/1/edit'],
            'deactivate listing' => ['/admin/products/{product}/deactivate'],
            'order' => ['/admin/orders/{order}'], 'reject' => ['/admin/orders/{order}/reject'],
            'cancel' => ['/admin/orders/{confirmed}/cancel'], 'refuse' => ['/admin/orders/{order}/refuse'],
        ];
    }

    #[DataProvider('screens')]
    public function testEveryAdminScreenRendersForAnAdmin(string $path): void
    {
        $order = $this->place('transfer', 'screen-1');
        $confirmed = $this->place('cod', 'screen-2');
        $this->orders->advanceStatus((string) $confirmed['order_number'], 'confirmed', $this->adminId);
        $this->signIn();
        $path = strtr($path, [
            '{weaver}' => (string) $this->weaver, '{product}' => (string) $this->product,
            '{order}' => (string) $order['order_number'], '{confirmed}' => (string) $confirmed['order_number'],
            '{customer}' => CustomerService::key('maria@example.com'),
        ]);

        $response = $this->get($path);

        $response->assertOk();
        self::assertStringContainsString('<meta name="robots" content="noindex">', $response->getContent(), $path);
        $response->assertInertia(fn (Page $page) => self::assertStringStartsWith('Admin/', $page->toArray()['component']));
        if (preg_match('#/(reject|refuse|cancel)$#', $path) === 1) {
            $response->assertInertia(fn (Page $page) => $page->where('dialog', fn ($dialog) => in_array($dialog, ['reject', 'refuse', 'cancel'], true)));
        }
    }

    public function testAdminCanDeleteUnusedProductAndCleansUpAssets(): void
    {
        $this->signIn();
        $slug = (string) DB::table('products')->where('id', $this->product)->value('slug');
        $uploadName = str_repeat('c', 32) . '.png';
        mkdir($this->dataDir . '/uploads', 0o775, true);
        mkdir($this->dataDir . '/models', 0o775, true);
        $uploadFile = $this->dataDir . '/uploads/' . $uploadName;
        $modelFile = $this->dataDir . '/models/' . $slug . '.glb';
        file_put_contents($uploadFile, 'img');
        file_put_contents($modelFile, 'glb');
        DB::table('product_images')->where('product_id', $this->product)->delete();
        DB::table('product_images')->insert([
            'product_id' => $this->product, 'path' => '/uploads/' . $uploadName, 'sort_order' => 0, 'is_primary' => 1,
        ]);

        $this->post('/admin/products/' . $this->product . '/delete')
            ->assertRedirect('/admin/products');

        self::assertNull(DB::table('products')->where('id', $this->product)->first());
        self::assertFileDoesNotExist($uploadFile);
        self::assertFileDoesNotExist($modelFile);
    }

    public function testAdminCannotDeleteProductReferencedByOrders(): void
    {
        $this->place('cod', 'keep-ordered-product');
        $this->signIn();

        $this->post('/admin/products/' . $this->product . '/delete')
            ->assertRedirect('/admin/products');

        self::assertNotNull(DB::table('products')->where('id', $this->product)->first());
    }
}
