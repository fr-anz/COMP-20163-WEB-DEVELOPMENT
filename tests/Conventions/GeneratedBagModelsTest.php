<?php

declare(strict_types=1);

namespace Tests\Conventions;

use App\Services\BagModelService;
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
    /** @return array<string, array{array<string, mixed>, list<string>}> config, expected pivots */
    public static function configs(): array
    {
        $base = [
            'dimensions' => ['width' => 30, 'height' => 24, 'depth' => 11],
            'colors' => ['body' => '#C9A877', 'trim' => '#7A4A2B', 'lining' => '#F3E7D3'],
            'material' => 'tikog', 'lining' => 'cotton',
        ];

        return [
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
    }

    /**
     * @param array<string, mixed> $config
     * @param list<string> $pivots
     */
    #[DataProvider('configs')]
    public function testGeneratedModelMeetsTheViewerContract(array $config, array $pivots): void
    {
        $models = new BagModelService(
            sys_get_temp_dir() . '/habi-generated-' . getmypid(),
            (string) config('habi.bag_models.blender'),
            base_path('tools/bag-models/generate.py'),
        );
        if (!$models->available()) {
            self::markTestSkipped('Blender is not installed (set HABI_BLENDER).');
        }
        $target = sys_get_temp_dir() . '/habi-generated-' . getmypid() . '/' . uniqid('bag-') . '.glb';

        try {
            $result = $models->generate('test-bag', $config, $target);
            $json = self::gltf($target);
        } finally {
            @unlink($target);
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
        // Handoff budget: 10k–30k triangles and at most ~2.5 MB.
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
