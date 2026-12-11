<?php

declare(strict_types=1);

namespace Tests\Http;

use App\Jobs\GenerateBagModel;
use App\Services\AdminProductService;
use App\Services\BagModelService;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Tests\TestSupport\HttpTestCase;

/**
 * Generated 3D models (BagModelService): an admin save builds one after the
 * response, the storefront links it unless a hand-made GLB exists, and
 * `bags:model` builds them on demand. Blender is replaced by a stub that
 * writes a fixed file; GeneratedBagModelsTest runs the real generator.
 */
final class GeneratedBagModelTest extends HttpTestCase
{
    private string $dataDir;
    private string $blender;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dataDir = sys_get_temp_dir() . '/habi-bag-models-' . getmypid() . '-' . uniqid();
        mkdir($this->dataDir . '/models', 0o777, true);
        // Stands in for Blender: writes the output path (last argument) and the summary line.
        $this->blender = $this->dataDir . '/blender';
        file_put_contents($this->blender, "#!/bin/sh\nfor arg; do prev=\$last; last=\$arg; done\ncp \"\$prev\" \"\$(dirname \"\$0\")/config.json\"\nprintf 'glTF-stub' > \"\$last\"\n"
            . "echo '{\"ok\": true, \"shape\": \"tote\", \"triangles\": 1234, \"bytes\": 9}'\n");
        chmod($this->blender, 0o755);
        config(['habi.data_dir' => $this->dataDir, 'habi.bag_models.blender' => $this->blender]);
        // A catalog bag without a hand-made GLB.
        DB::table('products')->where('slug', 'tala-kalupi')->update(['slug' => 'woven-test-sling']);
    }

    protected function tearDown(): void
    {
        foreach (glob($this->dataDir . '/models/{,.}*.glb', GLOB_BRACE) ?: [] as $file) {
            @unlink($file);
        }
        @unlink($this->dataDir . '/models/.build.lock');
        @unlink($this->dataDir . '/config.json');
        foreach (glob($this->dataDir . '/uploads/*') ?: [] as $file) {
            unlink($file);
        }
        @rmdir($this->dataDir . '/uploads');
        @rmdir($this->dataDir . '/models');
        @unlink($this->blender);
        @rmdir($this->dataDir);
        parent::tearDown();
    }

    public function testStorefrontLinksAndServesAGeneratedModel(): void
    {
        $this->getJson('/api/product/woven-test-sling/3d')->assertOk()->assertJsonMissingPath('model');

        file_put_contents($this->dataDir . '/models/woven-test-sling.glb', 'glTF-stub');
        $model = $this->getJson('/api/product/woven-test-sling/3d')->assertOk()->json('model');
        self::assertMatchesRegularExpression('#\A/models/woven-test-sling\.glb\?v=\d+\z#', $model);

        $response = $this->get('/models/woven-test-sling.glb');
        $response->assertOk()->assertHeader('Content-Type', 'model/gltf-binary');
        self::assertSame('glTF-stub', file_get_contents($response->baseResponse->getFile()->getPathname()));
        $this->get('/models/missing-bag.glb')->assertNotFound();
        $this->get('/models/..%2Fsecret.glb')->assertNotFound();
    }

    public function testHandMadeModelWins(): void
    {
        file_put_contents($this->dataDir . '/models/lakapati-buslo.glb', 'glTF-stub');

        $this->getJson('/api/product/lakapati-buslo/3d')->assertOk()
            ->assertJsonPath('model', '/assets/models/lakapati-buslo.glb');
    }

    public function testAdminSaveBuildsTheModelAfterTheResponse(): void
    {
        config(['habi.bag_models.auto' => true]);
        Bus::fake();
        $id = (int) DB::table('products')->where('slug', 'woven-test-sling')->value('id');
        $values = app(AdminProductService::class)->formValues(app(AdminProductService::class)->find($id));

        $this->withSession(['admin_id' => (int) DB::table('admins')->value('id'), 'admin_email' => 'admin@example.test'])
            ->post("/admin/products/{$id}", $values)->assertRedirect('/admin/products');

        Bus::assertDispatchedAfterResponse(GenerateBagModel::class, fn (GenerateBagModel $job) => $job->productId === $id);
    }

    public function testAdminSaveSkipsGenerationWithoutBlender(): void
    {
        config(['habi.bag_models.auto' => true, 'habi.bag_models.blender' => $this->dataDir . '/no-blender']);
        Bus::fake();
        $id = (int) DB::table('products')->where('slug', 'woven-test-sling')->value('id');
        $values = app(AdminProductService::class)->formValues(app(AdminProductService::class)->find($id));

        $this->withSession(['admin_id' => (int) DB::table('admins')->value('id'), 'admin_email' => 'admin@example.test'])
            ->post("/admin/products/{$id}", $values)->assertRedirect('/admin/products');

        Bus::assertNothingDispatched();
    }

    public function testJobBuildsRemovesAndLeavesHandMadeBagsAlone(): void
    {
        $id = (int) DB::table('products')->where('slug', 'woven-test-sling')->value('id');
        $path = $this->dataDir . '/models/woven-test-sling.glb';

        app()->call([new GenerateBagModel($id), 'handle']);
        self::assertSame('glTF-stub', file_get_contents($path));
        self::assertSame([], glob($this->dataDir . '/models/.*.glb'), 'no partial file is left behind');

        DB::table('products')->where('id', $id)->update(['three_config' => null]);
        app()->call([new GenerateBagModel($id), 'handle']);
        self::assertFileDoesNotExist($path);

        $handMade = (int) DB::table('products')->where('slug', 'lakapati-buslo')->value('id');
        app()->call([new GenerateBagModel($handMade), 'handle']);
        self::assertFileDoesNotExist($this->dataDir . '/models/lakapati-buslo.glb');
    }

    public function testJobLogsAFailedBuildInsteadOfThrowing(): void
    {
        file_put_contents($this->blender, "#!/bin/sh\necho 'Traceback: boom' >&2\nexit 1\n");
        $id = (int) DB::table('products')->where('slug', 'woven-test-sling')->value('id');

        app()->call([new GenerateBagModel($id), 'handle']);

        self::assertFileDoesNotExist($this->dataDir . '/models/woven-test-sling.glb');
    }

    public function testCommandBuildsNamedAndMissingModels(): void
    {
        $this->artisan('bags:model')->assertExitCode(2);
        $this->artisan('bags:model', ['slugs' => ['nope']])->assertFailed();
        $this->artisan('bags:model', ['slugs' => ['lakapati-buslo']])
            ->expectsOutputToContain('hand-made model')->assertSuccessful();

        $this->artisan('bags:model', ['--missing' => true])
            ->expectsOutputToContain('woven-test-sling: 1,234 triangles')->assertSuccessful();
        self::assertFileExists($this->dataDir . '/models/woven-test-sling.glb');
        $this->artisan('bags:model', ['--missing' => true])->expectsOutputToContain('Nothing to build')->assertSuccessful();

        $out = $this->dataDir . '/review.glb';
        $this->artisan('bags:model', ['slugs' => ['lakapati-buslo'], '--out' => $out])->assertSuccessful();
        self::assertFileExists($out);
        @unlink($out);

        config(['habi.bag_models.blender' => $this->dataDir . '/no-blender']);
        $this->artisan('bags:model', ['--all' => true])->expectsOutputToContain('HABI_BLENDER')->assertFailed();
    }

    public function testJobAndCommandPassOnlyTheResolvedPrimaryPhotoToBlender(): void
    {
        $slug = 'woven-test-sling';
        $id = DB::table('products')->where('slug', $slug)->value('id');
        $rows = DB::table('product_images')->where('product_id', $id);
        $rows->delete();
        $asset = '/assets/img/products/tala-kalupi.webp';
        $name = str_repeat('a', 32) . '.png';
        mkdir($this->dataDir . '/uploads');
        $stored = $this->dataDir . '/uploads/' . $name;
        copy(base_path('tests/Fixtures/images/tiny.png'), $stored);
        $link = str_repeat('b', 32) . '.png';
        symlink(base_path('tests/Fixtures/images/tiny.png'), $this->dataDir . '/uploads/' . $link);
        $paths = [
            '/uploads/' . $link => null,
            '/uploads/' . $name => $stored, $asset => public_path(ltrim($asset, '/')),
            '/uploads/not-an-upload.png' => null, '/assets/../assets/img/products/tala-kalupi.webp' => null,
            '/assets/img/products/tala-kalupi.svg' => null, 'https://example.com/photo.jpg' => null,
            '/assets/missing.png' => null,
        ];
        // Lower sort order alone cannot outrank a primary. Within primary
        // rows, first sort order then id selects the photo consistently.
        DB::table('product_images')->insert([
            ['product_id' => $id, 'is_primary' => 0, 'sort_order' => 0, 'path' => $asset],
            ['product_id' => $id, 'is_primary' => 1, 'sort_order' => 10, 'path' => $asset],
        ]);
        $primary = DB::table('product_images')->insertGetId([
            'product_id' => $id, 'is_primary' => 1, 'sort_order' => 2, 'path' => $asset,
        ]);
        DB::table('product_images')->insert(['product_id' => $id, 'is_primary' => 1, 'sort_order' => 2, 'path' => $asset]);
        foreach ($paths as $path => $expected) {
            DB::table('product_images')->where('id', $primary)->update(['path' => $path]);
            app()->call([new GenerateBagModel((int) $id), 'handle']);
            $this->assertPhoto($expected);
            $this->artisan('bags:model', ['slugs' => [$slug]])->assertSuccessful();
            $this->assertPhoto($expected);
        }
        $this->artisan('bags:model', ['slugs' => [$slug], '--photo' => $stored])->assertSuccessful();
        $this->assertPhoto($stored);
        $this->artisan('bags:model', ['--all' => true, '--photo' => $stored])->assertExitCode(2);
    }

    public function testBlenderHoldsTheSharedLockEvenWithAReviewOutput(): void
    {
        file_put_contents($this->blender, '#!' . PHP_BINARY . "\n" . <<<'PHP'
            <?php
            $lock = fopen(__DIR__ . '/models/.build.lock', 'c');
            if (flock($lock, LOCK_EX | LOCK_NB)) {
                exit(1);
            }
            file_put_contents(end($argv), 'glTF-stub');
            echo '{"ok":true,"triangles":1234}';
            PHP);
        $out = $this->dataDir . '/locked-review.glb';
        try {
            $this->artisan('bags:model', ['slugs' => ['woven-test-sling'], '--out' => $out])->assertSuccessful();
            $lock = fopen($this->dataDir . '/models/.build.lock', 'c');
            self::assertTrue(flock($lock, LOCK_EX | LOCK_NB));
            fclose($lock);
        } finally {
            @unlink($out);
        }
    }

    private function assertPhoto(?string $expected): void
    {
        $file = $this->dataDir . '/config.json';
        $input = json_decode(file_get_contents($file), true, flags: JSON_THROW_ON_ERROR);
        self::assertArrayHasKey('photo', $input);
        self::assertSame($expected, $input['photo']);
        unlink($file);
    }

    public function testServiceRejectsUnsafeSlugs(): void
    {
        $models = app(BagModelService::class);
        self::assertNull($models->url('../etc'));
        $this->expectException(\RuntimeException::class);
        $models->path('../etc');
    }
}
