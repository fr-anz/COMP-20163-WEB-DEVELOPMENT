<?php

declare(strict_types=1);

namespace Tests\Http;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Page;
use PDO;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestSupport\HttpTestCase;
use Tests\TestSupport\WeaverFixtures;

/**
 * Weaver accounts through HTTP (R34–R37, N10): a weaver sees and changes
 * only their own bags, stock and orders, never customer contact details;
 * other weavers' resources are 404.
 */
final class WeaverRoutesTest extends HttpTestCase
{
    use WeaverFixtures;

    private string $dataDir;
    private int $lita;
    private int $rosa;
    private int $litaBag;
    private int $rosaBag;

    protected function database(): PDO
    {
        $pdo = DB::connection()->getPdo();
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

        return $pdo;
    }

    protected function setUp(): void
    {
        parent::setUp();
        $this->lita = $this->insertWeaver('lita', 'lita-password');
        $this->rosa = $this->insertWeaver('rosa', 'rosa-password');
        $this->litaBag = $this->insertWeaverProduct($this->lita, 'LITA-OWN', 2);
        $this->rosaBag = $this->insertWeaverProduct($this->rosa, 'ROSA-OWN', 2);
        $this->insertWeaverOrder('H-20261120-0001', [[$this->litaBag, $this->lita, 1, 150000]], 'delivered', 'paid');
        $this->insertWeaverOrder('H-20261120-0002', [[$this->rosaBag, $this->rosa, 1, 150000]], 'delivered', 'paid');
        $this->dataDir = sys_get_temp_dir() . '/habi-weaver-' . getmypid() . '-' . uniqid();
        config(['habi.data_dir' => $this->dataDir]);
    }

    protected function tearDown(): void
    {
        foreach (glob($this->dataDir . '/uploads/*') ?: [] as $file) {
            @unlink($file);
        }
        @rmdir($this->dataDir . '/uploads');
        @rmdir($this->dataDir);
        parent::tearDown();
    }

    private function signIn(int $weaverId): void
    {
        $this->withSession(['weaver_id' => $weaverId, 'weaver_email' => 'lita@weavers.test']);
    }

    private function productRow(int $id): array
    {
        return (array) DB::table('products')->where('id', $id)->first();
    }

    private function listingInput(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Weaver New Tote', 'category' => 'Tote', 'fiber' => 'tikog',
            'materials' => 'Tikog', 'place_of_make' => 'Basey, Samar', 'community' => 'Basey',
            'region' => 'Eastern Visayas (Region VIII)', 'technique' => 'Banig plaiting',
            'description' => 'Market tote.', 'story' => 'Woven at home.', 'price' => '1500',
            'stock' => '3', 'low_stock_threshold' => '1', 'width' => '30', 'height' => '25', 'depth' => '10',
        ], $overrides);
    }

    public function testThereAreTwentyOneWeaverRoutes(): void
    {
        $routes = [];
        foreach (Route::getRoutes() as $route) {
            if (str_starts_with($route->uri(), 'weaver') && !str_starts_with($route->uri(), 'weavers')) {
                foreach (array_diff($route->methods(), ['HEAD']) as $method) {
                    $routes[] = $method . ' /' . $route->uri();
                }
            }
        }
        self::assertCount(21, $routes, 'A new weaver route must be added here and tested.');
    }

    /** @return array<string, array{string, string, array<string, string>}> */
    public static function foreignResourceRoutes(): array
    {
        $stock = ['expected_stock' => '2', 'change' => '5', 'reason' => 'Restock received', 'note' => ''];

        return [
            'edit form' => ['GET', '/weaver/products/{rosaBag}/edit', []],
            'update' => ['POST', '/weaver/products/{rosaBag}', ['name' => 'Taken over']],
            'archive form' => ['GET', '/weaver/products/{rosaBag}/archive', []],
            'archive' => ['POST', '/weaver/products/{rosaBag}/archive', []],
            'availability' => ['POST', '/weaver/products/{rosaBag}/availability', ['available' => '0']],
            'stock change' => ['POST', '/weaver/products/{rosaBag}/stock', $stock],
            'adjust form' => ['GET', '/weaver/stock/{rosaBag}/adjust', []],
            'review' => ['GET', '/weaver/stock/{rosaBag}/review?change=5&reason=Restock+received', []],
            'order detail' => ['GET', '/weaver/orders/H-20261120-0002', []],
            'missing product' => ['GET', '/weaver/products/999999/edit', []],
            'missing order' => ['GET', '/weaver/orders/H-29991231-9999', []],
        ];
    }

    #[DataProvider('foreignResourceRoutes')]
    public function testAnotherWeaversResourceIsNotFoundAndUnchanged(string $method, string $path, array $body): void
    {
        $this->signIn($this->lita);
        $before = $this->productRow($this->rosaBag);
        $audit = DB::table('stock_audit')->count();

        $response = $this->call($method, str_replace('{rosaBag}', (string) $this->rosaBag, $path), $body);

        $response->assertNotFound();
        self::assertStringNotContainsString('ROSA-OWN', $response->getContent());
        self::assertSame($before, $this->productRow($this->rosaBag));
        self::assertSame($audit, DB::table('stock_audit')->count());
    }

    public function testSignedOutAdminOnlyAndDeactivatedSessionsGoToWeaverSignIn(): void
    {
        $deactivated = $this->insertWeaver('gone', 'x', false);
        foreach (['GET /weaver', 'GET /weaver/products', 'POST /weaver/products/1', 'GET /weaver/orders/H-20261120-0001', 'POST /weaver/logout'] as $route) {
            [$method, $path] = explode(' ', $route);
            foreach ([[], ['admin_id' => 1], ['weaver_id' => $deactivated]] as $session) {
                $this->flushSession();
                $this->withSession($session);
                $response = $this->call($method, $path);
                self::assertSame(303, $response->getStatusCode(), $route);
                self::assertStringEndsWith('/weaver/login', (string) $response->headers->get('Location'));
                self::assertNull(session('weaver_id'));
            }
        }
    }

    public function testListPagesShowOnlyOwnRowsAndAreNoindex(): void
    {
        $this->signIn($this->lita);
        foreach (['/weaver', '/weaver/products', '/weaver/stock', '/weaver/orders', '/weaver/earnings', '/weaver/profile', '/weaver/products/new'] as $path) {
            $response = $this->get($path);
            $html = $response->getContent();
            $response->assertOk();
            self::assertStringContainsString('<meta name="robots" content="noindex">', $html, $path);
            self::assertSame('noindex, nofollow', $response->headers->get('X-Robots-Tag'), $path);
            self::assertStringNotContainsString('ROSA-OWN', $html, $path);
            self::assertStringNotContainsString('H-20261120-0002', $html, $path);
            self::assertStringNotContainsString('buyer@example.test', $html, $path);
        }
        $this->get('/weaver/products')->assertInertia(fn (Page $page) => $page->component('Weaver/Products')->where('products.0.name', 'Bag LITA-OWN'));
        $this->get('/weaver/orders')->assertInertia(fn (Page $page) => $page->where('orders.0.order_number', 'H-20261120-0001'));
        $this->get('/weaver/profile')->assertInertia(fn (Page $page) => $page->where('values.display_name', 'Lita Weaver'));
    }

    public function testOwnResourcesWork(): void
    {
        $this->signIn($this->lita);
        $id = (string) $this->litaBag;

        $this->get('/weaver/products/' . $id . '/edit')->assertOk();
        $this->get('/weaver/products/' . $id . '/archive')->assertOk();
        $this->get('/weaver/stock/' . $id . '/adjust')->assertOk();
        $this->get('/weaver/stock/' . $id . '/review?change=3&reason=Restock+received')->assertOk()
            ->assertInertia(fn (Page $page) => $page->where('dialog.type', 'review')->where('dialog.preview.new_stock', 5));

        $order = $this->get('/weaver/orders/H-20261120-0001');
        $order->assertOk()->assertInertia(fn (Page $page) => $page->where('order.shipping_city', 'Tacloban'));
        self::assertStringNotContainsString('Maria Buyer', $order->getContent());
        self::assertStringNotContainsString('12 Secret Street', $order->getContent());

        $this->post('/weaver/products/' . $id . '/stock', ['expected_stock' => '2', 'change' => '3', 'reason' => 'Restock received', 'note' => 'new batch'])
            ->assertStatus(303);
        self::assertSame(5, (int) $this->productRow($this->litaBag)['stock']);
        $audit = DB::table('stock_audit')->where('product_id', $id)->orderByDesc('id')->first();
        self::assertSame($this->lita, (int) $audit->weaver_id);
        self::assertNull($audit->admin_id);

        $this->post('/weaver/products/' . $id . '/availability', ['available' => '0']);
        self::assertSame(0, (int) $this->productRow($this->litaBag)['is_available']);

        $this->post('/weaver/products/' . $id, $this->listingInput(['name' => 'Lita Renamed']))->assertRedirect('/weaver/products');
        self::assertSame('Lita Renamed', $this->productRow($this->litaBag)['name']);

        $this->post('/weaver/products/' . $id . '/archive');
        self::assertSame('archived', $this->productRow($this->litaBag)['listing_status']);

        $this->get('/weaver/earnings')->assertInertia(fn (Page $page) => $page
            ->where('earnings.share_percent', 100)
            ->where('earnings.earned_centavos', 150000));
    }

    public function testCreateAssignsTheSignedInWeaverAndPendingReview(): void
    {
        $this->signIn($this->lita);
        $image = UploadedFile::fake()->createWithContent('tiny.png', (string) file_get_contents(base_path() . '/tests/Fixtures/images/tiny.png'));

        $this->post('/weaver/products', $this->listingInput(['weaver_id' => (string) $this->rosa, 'listing_status' => 'active', 'image' => $image]))
            ->assertStatus(303);
        $row = DB::table('products')->where('name', 'Weaver New Tote')->first();
        self::assertSame($this->lita, (int) $row->weaver_id);
        self::assertSame('pending_review', $row->listing_status);
        self::assertNull($row->three_config);
        self::assertCount(1, glob($this->dataDir . '/uploads/*.png') ?: []);

        $this->post('/weaver/products', $this->listingInput(['name' => 'No Image Tote']))->assertRedirect('/weaver/products/new');
        $this->get('/weaver/products/new')->assertOk();
    }

    public function testAnApprovedWeaverBagReachesTheCatalogueAndTheWeaverPage(): void
    {
        $this->get('/products')->assertOk();
        $this->get('/weavers/lita')->assertOk();

        $this->signIn($this->lita);
        $image = UploadedFile::fake()->createWithContent('tiny.png', (string) file_get_contents(base_path() . '/tests/Fixtures/images/tiny.png'));
        $this->post('/weaver/products', $this->listingInput(['image' => $image]))->assertStatus(303);
        $id = (int) DB::table('products')->where('name', 'Weaver New Tote')->value('id');

        $this->flushSession();
        $this->withSession(['admin_id' => 1, 'admin_email' => 'admin@example.test']);
        $this->get('/admin')->assertInertia(fn (Page $page) => $page->where('metrics.pending_review', 1));
        $this->post('/admin/products/' . $id . '/approve');
        $this->get('/admin')->assertInertia(fn (Page $page) => $page->where('metrics.pending_review', 0));
        self::assertSame('active', $this->productRow($id)['listing_status']);
        $this->flushSession();

        $this->get('/products')->assertInertia(fn (Page $page) => $page
            ->where('products', fn ($products) => collect($products)->contains('name', 'Weaver New Tote')));
        $this->get('/weavers/lita')->assertInertia(fn (Page $page) => $page
            ->where('products', fn ($products) => collect($products)->contains('name', 'Weaver New Tote')));
    }

    public function testDeactivatedListingCannotBeChangedOrReactivated(): void
    {
        $this->signIn($this->lita);
        $id = $this->insertWeaverProduct($this->lita, 'LITA-OFF', 2, 'deactivated');
        $before = $this->productRow($id);

        $this->get('/weaver/products/' . $id . '/edit')->assertInertia(fn (Page $page) => $page->where('dialog.product.listing_status', 'deactivated'));
        foreach (
            [
                ['/weaver/products/' . $id, $this->listingInput()],
                ['/weaver/products/' . $id . '/archive', []],
                ['/weaver/products/' . $id . '/availability', ['available' => '0']],
                ['/weaver/products/' . $id . '/stock', ['expected_stock' => '2', 'change' => '1', 'reason' => 'Restock received']],
            ] as [$path, $body]
        ) {
            $this->post($path, $body)->assertStatus(303);
        }
        self::assertSame($before, $this->productRow($id));
    }

    public function testProfileEditChangesOnlyTheSignedInWeaver(): void
    {
        $this->signIn($this->lita);
        $rosaBefore = (array) DB::table('weavers')->where('id', $this->rosa)->first();

        $this->post('/weaver/profile', [
            'id' => (string) $this->rosa, 'email' => 'hijack@example.test', 'display_name' => 'Nanay Lita',
            'community' => 'Basey, Samar', 'region' => 'Eastern Visayas (Region VIII)', 'fibers' => 'tikog',
            'techniques' => 'Banig plaiting', 'story' => 'Weaving since childhood.',
        ])->assertStatus(303);

        $lita = DB::table('weavers')->where('id', $this->lita)->first();
        self::assertSame('Nanay Lita', $lita->display_name);
        self::assertSame('lita@weavers.test', $lita->email);
        self::assertSame($rosaBefore, (array) DB::table('weavers')->where('id', $this->rosa)->first());

        $this->post('/weaver/profile', ['display_name' => ''])->assertRedirect('/weaver/profile');
        $this->get('/weaver/profile')->assertOk();
    }

    public function testSignInIsGenericThrottledAndHoldsOneStaffRole(): void
    {
        $this->get('/weaver/login')->assertOk()->assertInertia(fn (Page $page) => $page->component('Weaver/Login'));

        $this->withSession(['admin_id' => 1, 'admin_email' => 'admin@example.test']);
        $this->post('/weaver/login', ['email' => 'lita@weavers.test', 'password' => 'lita-password'])->assertRedirect('/weaver');
        self::assertSame($this->lita, session('weaver_id'));
        self::assertNull(session('admin_id'));
        $this->get('/weaver/login')->assertRedirect('/weaver');

        $this->post('/weaver/logout')->assertRedirect('/weaver/login');
        self::assertNull(session('weaver_id'));

        $this->insertWeaver('former', 'former-password', false);
        foreach ([['lita@weavers.test', 'wrong'], ['nobody@weavers.test', 'x'], ['former@weavers.test', 'former-password']] as [$email, $password]) {
            $this->post('/weaver/login', ['email' => $email, 'password' => $password]);
            $this->get('/weaver/login')->assertOk()->assertInertia(fn (Page $page) => $page->where('message', 'Invalid email or password.'));
            self::assertNull(session('weaver_id'));
        }

        for ($i = 0; $i < 5; $i++) {
            $this->post('/weaver/login', ['email' => 'rosa@weavers.test', 'password' => 'wrong']);
        }
        $this->get('/weaver/login')->assertOk()->assertInertia(fn (Page $page) => $page
            ->where('message', fn (string $message) => str_contains($message, 'Too many failed sign-in attempts')));
    }
}
