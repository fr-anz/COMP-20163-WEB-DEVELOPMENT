<?php

declare(strict_types=1);

namespace Tests\Conventions;

use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * The 3D viewer (resources/js/viewer/viewer3d.js) binds Peek inside to named
 * nodes in each GLB. A model exported without them breaks the viewer, so the
 * names from docs/BLENDER-3D-HANDOFF.md are checked here.
 */
final class BagModelsTest extends TestCase
{
    /** Nodes the viewer dereferences without a fallback. */
    private const REQUIRED = ['BagRoot', 'Body', 'Interior', 'InteriorTarget'];

    /** Shape-specific pivots the viewer animates when present. */
    private const PIVOTS = [
        'habagat-tampipi' => ['FlapPivot'],
        'lakapati-buslo' => ['HandlePivot_Front', 'HandlePivot_Back'],
        'mayari-pitaka' => ['HandlePivot_Front', 'HandlePivot_Back'],
        'tala-kalupi' => [],
        'woven-toggle-clutch' => ['FlapPivot'],
    ];

    /** @return array<string, array{string}> */
    public static function models(): array
    {
        $models = [];
        foreach (glob(dirname(__DIR__, 2) . '/public/assets/models/*.glb') ?: [] as $file) {
            $models[basename($file, '.glb')] = [$file];
        }

        return $models;
    }

    public function testEveryModelIsKnown(): void
    {
        self::assertEqualsCanonicalizing(
            array_keys(self::PIVOTS),
            array_keys(self::models()),
            'Every shipped GLB needs an entry in PIVOTS, and every entry a GLB.'
        );
    }

    #[DataProvider('models')]
    public function testModelHasTheNodesTheViewerNeeds(string $file): void
    {
        $names = self::nodeNames($file);
        $slug = basename($file, '.glb');

        foreach ([...self::REQUIRED, ...(self::PIVOTS[$slug] ?? [])] as $node) {
            self::assertContains($node, $names, "{$slug}.glb lacks the {$node} node");
        }
    }

    /** @return list<string> */
    private static function nodeNames(string $file): array
    {
        $bytes = (string) file_get_contents($file);
        self::assertSame('glTF', substr($bytes, 0, 4), basename($file) . ' is not a binary glTF');
        $length = unpack('V', substr($bytes, 12, 4))[1];
        $json = json_decode(substr($bytes, 20, $length), true, flags: JSON_THROW_ON_ERROR);

        return array_values(array_filter(array_map(fn (array $node) => $node['name'] ?? null, $json['nodes'] ?? [])));
    }
}
