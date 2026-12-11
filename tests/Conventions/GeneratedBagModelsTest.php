<?php

declare(strict_types=1);

namespace Tests\Conventions;

use App\Services\BagModelService;
use Database\Seeders\ProductCatalog;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Runs tools/bag-models/generate.py in real Blender for every shape and
 * handle style the admin form offers, plus broken input, and checks each
 * GLB against the viewer contract in docs/BLENDER-3D-HANDOFF.md. Skipped
 * when Blender is not installed (set HABI_BLENDER to run it).
 */
final class GeneratedBagModelsTest extends TestCase
{
    /** @return array<string, array{array<string, mixed>, list<string>, 2?: string, 3?: bool}> config, expected pivots */
    public static function configs(): array
    {
        $base = [
            'dimensions' => ['width' => 30, 'height' => 24, 'depth' => 11],
            'colors' => ['body' => '#C9A877', 'trim' => '#7A4A2B', 'lining' => '#F3E7D3'],
            'material' => 'tikog', 'lining' => 'cotton',
        ];

        $cases = [
            'tote, double handles, every pocket' => [$base + ['shape' => 'tote', 'handle_style' => 'double_handles',
                'pockets' => ['interior_zip', 'slip_pocket', 'pen_slip', 'bottle_slip', 'back_slip', 'divider_pocket',
                    'key_leash', 'exterior_zip']], ['HandlePivot_Front', 'HandlePivot_Back']],
            'satchel, top handle, checker bands' => [$base + ['shape' => 'satchel', 'handle_style' => 'top_handle',
                'pattern' => ['kind' => 'checker', 'cell' => 1.2, 'colors' => ['#C9A877', '#B08F62'],
                    'bands' => [['at' => .4, 'height' => .15, 'colors' => ['#A8462C', '#E8B94D']]]]], ['FlapPivot']],
            'sling, crossbody strap, stripes' => [$base + ['shape' => 'sling', 'handle_style' => 'crossbody_strap',
                'material' => 'canvas', 'pattern' => ['kind' => 'stripes', 'period' => 4, 'colors' => ['#A8462C', '#352820']]], []],
            'sling, top handle' => [$base + ['shape' => 'sling', 'handle_style' => 'top_handle', 'material' => 'leather'],
                ['HandlePivot_Back']],
            'clutch, pixel motif' => [$base + ['shape' => 'clutch', 'handle_style' => 'none',
                'dimensions' => ['width' => 27, 'height' => 16, 'depth' => 3],
                'pattern' => ['kind' => 'pixel', 'tile' => 8, 'grid' => 11, 'base' => '#E8B94D', 'motif' => '#426A94']],
                ['FlapPivot']],
            'nonsense falls back to a tote' => [['shape' => 'cube', 'dimensions' => ['width' => 'wide'],
                'colors' => ['body' => 'red'], 'pockets' => 'all', 'pattern' => ['kind' => 'plaid']],
                ['HandlePivot_Front', 'HandlePivot_Back']],
        ];
        foreach (ProductCatalog::products() as $product) {
            $config = $product['three_config'];
            $cases[$product['slug']] = [$config, match ($config['shape']) {
                'tote' => ['HandlePivot_Front', 'HandlePivot_Back'],
                'sling' => ['HandlePivot_Back'],
                default => ['FlapPivot'],
            }, $product['slug'] . '.webp', true];
        }
        foreach (['missing.png', 'corrupt.png', 'tiny.png'] as $file) {
            $cases[$file] = [[], ['HandlePivot_Front', 'HandlePivot_Back'], $file, false];
        }
        $cases['opaque studio'] = [[], ['HandlePivot_Front', 'HandlePivot_Back'], 'studio-bag.png', true];

        return $cases;
    }

    /**
     * @param array<string, mixed> $config
     * @param list<string> $pivots
     */
    #[DataProvider('configs')]
    public function testGeneratedModelMeetsTheViewerContract(
        array $config,
        array $pivots,
        ?string $fixture = null,
        bool $textured = false,
    ): void {
        $models = new BagModelService(
            sys_get_temp_dir() . '/habi-generated-' . getmypid(),
            (string) config('habi.bag_models.blender'),
            base_path('tools/bag-models/generate.py'),
        );
        if (!$models->available()) {
            self::markTestSkipped('Blender is not installed (set HABI_BLENDER).');
        }
        $target = sys_get_temp_dir() . '/habi-generated-' . getmypid() . '/' . uniqid('bag-') . '.glb';

        $photo = match ($fixture) {
            null => null,
            'missing.png', 'corrupt.png' => $target . '-' . $fixture,
            'tiny.png', 'studio-bag.png' => base_path('tests/Fixtures/images/' . $fixture),
            default => public_path('assets/img/products/' . $fixture),
        };
        if ($fixture === 'corrupt.png') {
            mkdir(dirname($target), 0o775, true);
            file_put_contents($photo, 'invalid raster data');
        }
        try {
            $result = $models->generate('test-bag', $config, $target, $photo);
            $json = self::gltf($target);
            $images = array_column($json['images'], 'name');
            self::assertContains($textured ? 'photo-weave-albedo' : 'weave-albedo', $images);
            self::assertContains('weave-normal', $images);
            self::assertContains('weave-roughness', $images);
            foreach ($json['images'] as $image) {
                self::assertSame('image/webp', $image['mimeType']);
                self::assertContains($image['name'], [
                    'photo-weave-albedo', 'weave-albedo', 'weave-normal', 'weave-roughness',
                    'leather-normal', 'lining-albedo', 'cloth-normal', 'pocket-albedo',
                ]);
            }
            if ($fixture === 'studio-bag.png' || ($textured && isset($config['colors']['handle']))) {
                $materials = array_column($json['materials'], null, 'name');
                $actual = $materials['Handle leather']['pbrMetallicRoughness']['baseColorFactor'];
                // Studio handle samples #854724. Catalog bags retain their explicit leather color.
                $hex = $config['colors']['handle'] ?? '#854724';
                foreach (str_split(substr($hex, 1), 2) as $index => $channel) {
                    $v = hexdec($channel) / 255;
                    $linear = $v <= .04045 ? $v / 12.92 : (($v + .055) / 1.055) ** 2.4;
                    self::assertEqualsWithDelta($linear, $actual[$index], .004);
                }
            }
            if ($textured) {
                self::assertStringNotContainsString(file_get_contents($photo), file_get_contents($target));
            }
        } finally {
            @unlink($target);
            @unlink(dirname($target) . '/.build.lock');
            if ($fixture === 'corrupt.png') {
                @unlink($photo);
            }
            @rmdir(dirname($target));
        }

        $names = array_column($json['nodes'], 'name');
        foreach (['BagRoot', 'Body', 'Interior', 'InteriorTarget', ...$pivots] as $node) {
            self::assertContains($node, $names, "missing {$node}");
        }
        foreach (array_diff(['FlapPivot', 'HandlePivot_Front', 'HandlePivot_Back'], $pivots) as $node) {
            self::assertNotContains($node, $names, "unexpected {$node}");
        }
        if (in_array('FlapPivot', $pivots, true)) {
            $flap = $json['nodes'][array_search('FlapPivot', $names, true)];
            self::assertLessThan(-1.5, $flap['extras']['openAngle'] ?? 0, 'FlapPivot needs an openAngle');
        }
        self::assertSame('habi-bag-models/1', $json['scenes'][0]['extras']['generator'] ?? null);
        self::assertEmpty($json['cameras'] ?? [], 'no cameras');
        self::assertArrayNotHasKey('KHR_lights_punctual', $json['extensions'] ?? [], 'no lights');
        if ($textured && ($config['shape'] ?? null) === 'satchel' && ($config['handle_style'] ?? null) === 'top_handle') {
            $mount = $json['nodes'][array_search('Handle mount', $names, true)];
            // The fixed top handle must sit behind the open flap's sweep.
            self::assertLessThan($flap['translation'][2] - .016, $mount['translation'][2]);
        }
        $triangles = 0;
        foreach ($json['meshes'] as $mesh) {
            foreach ($mesh['primitives'] as $primitive) {
                self::assertSame(4, $primitive['mode'] ?? 4);
                $triangles += intdiv($json['accessors'][$primitive['indices']]['count'], 3);
            }
        }
        self::assertSame($triangles, $result['triangles']);
        // Handoff mesh and download budgets.
        self::assertGreaterThan(5_000, $result['triangles']);
        self::assertLessThan(30_000, $result['triangles']);
        self::assertLessThan(2_500_000, $result['bytes']);
    }

    /** @return array<string, mixed> */
    private static function gltf(string $file): array
    {
        $bytes = (string) file_get_contents($file);
        self::assertSame('glTF', substr($bytes, 0, 4));
        $length = unpack('V', substr($bytes, 12, 4))[1];

        return json_decode(substr($bytes, 20, $length), true, flags: JSON_THROW_ON_ERROR);
    }
}
