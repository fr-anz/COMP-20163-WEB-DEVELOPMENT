<?php

declare(strict_types=1);

namespace Database\Seeders;

/**
 * The Habi catalog: four native-fiber bags, one per category, each made by
 * one sample weaver from SampleContent (SDD §15.2, N7). Prices are integer
 * centavos (₱1 = 100). three_config.material is the bag's fiber.
 *
 * Image paths are public asset URLs served from public/assets/img/products/,
 * each a product photo (WebP, transparent background). The original SVG
 * drawings stay beside them for images chosen before Habi v3.
 */
final class ProductCatalog
{
    /**
     * @return list<array{
     *     sku: string, slug: string, name: string, category: string, weaver: string,
     *     fiber: string, technique: string, story: string,
     *     description: string, materials: string, place_of_make: string,
     *     price_centavos: int, stock: int, low_stock_threshold: int,
     *     dimensions: array{width: int, height: int, depth: int},
     *     three_config: array<string, mixed>
     * }>
     */
    public static function products(): array
    {
        return [
            [
                'sku' => 'HBI-TOT-001',
                'slug' => 'sinag-tote',
                'name' => 'Sinag Tote',
                'category' => 'Tote',
                'weaver' => 'nena-quezon',
                'fiber' => 'buri',
                'technique' => 'Checker plaiting',
                'story' => SampleContent::prose(<<<'TXT'
                    Nena plaits the Sinag Tote in Sampaloc, Quezon, from buri palm leaf that is
                    stripped, sun-dried, boiled and flattened before it is cut into strips. The
                    two-tone checker is the over-under plait of the market bayong, with the
                    coloured mosaic bands worked in as the body rises.

                    Buri leaves are prized for their strength, and the close checker gives the
                    tote firm sides for a full morning-market load.
                    TXT),
                'description' => 'A roomy morning-market tote in a two-tone checker of buri strips, '
                    . 'with mosaic bands of rust, gold, green and blue.',
                'materials' => 'Buri palm strips, cotton lining',
                'place_of_make' => 'Handwoven in the Philippines',
                'price_centavos' => 165000,
                'stock' => 12,
                'low_stock_threshold' => 3,
                'dimensions' => ['width' => 38, 'height' => 34, 'depth' => 14],
                'three_config' => [
                    'shape' => 'tote',
                    'dimensions' => ['width' => 38, 'height' => 34, 'depth' => 14],
                    'colors' => [
                        'body' => '#C9A877', 'trim' => '#B08F62', 'lining' => '#F3E7D3',
                        'handle' => '#B08F62', 'handle_secondary' => '#C9A877',
                    ],
                    'handle_style' => 'double_handles',
                    'material' => 'buri',
                    'lining' => 'cotton',
                    'pockets' => ['interior_zip', 'slip_pocket'],
                    'pattern' => [
                        'kind' => 'checker',
                        'cell' => 1.4,
                        'colors' => ['#C9A877', '#B08F62'],
                        'bands' => [
                            ['at' => 0.53, 'height' => 0.15, 'colors' => ['#A8462C', '#E8B94D', '#436D51', '#426A94']],
                            ['at' => 0.055, 'height' => 0.15, 'colors' => ['#A8462C', '#E8B94D', '#436D51', '#426A94']],
                        ],
                    ],
                ],
            ],
            [
                'sku' => 'HBI-SAT-001',
                'slug' => 'lupa-satchel',
                'name' => 'Lupa Satchel',
                'category' => 'Satchel',
                'weaver' => 'rosa-basey',
                'fiber' => 'tikog',
                'technique' => 'Banig plaiting',
                'story' => SampleContent::prose(<<<'TXT'
                    Rosa plaits the Lupa Satchel in Basey, Samar, known as the banig capital of
                    the Philippines, from tikog grown in the town, pulled by hand, dyed and pressed
                    flat. The fine checker and the green, gold and cream bands come from the same
                    plaiting tradition as Basey's patterned mats.
                    TXT),
                'description' => 'A structured satchel in a fine tikog checker with a single top handle '
                    . 'and green, gold and cream mosaic bands.',
                'materials' => 'Tikog grass, brass-style hardware, cotton twill lining',
                'place_of_make' => 'Handwoven in the Philippines',
                'price_centavos' => 285000,
                'stock' => 6,
                'low_stock_threshold' => 3,
                'dimensions' => ['width' => 28, 'height' => 22, 'depth' => 11],
                'three_config' => [
                    'shape' => 'satchel',
                    'dimensions' => ['width' => 28, 'height' => 22, 'depth' => 11],
                    'colors' => [
                        'body' => '#C9A877', 'trim' => '#B08F62', 'lining' => '#F3E7D3',
                        'handle' => '#B08F62',
                    ],
                    'handle_style' => 'top_handle',
                    'material' => 'tikog',
                    'lining' => 'cotton',
                    'pockets' => ['interior_zip', 'pen_slip'],
                    'pattern' => [
                        'kind' => 'checker',
                        'cell' => 1.0,
                        'colors' => ['#C9A877', '#B08F62'],
                        'bands' => [
                            ['at' => 0.40, 'height' => 0.17, 'colors' => ['#436D51', '#E8B94D', '#FFFCF6']],
                            ['at' => 0.0, 'height' => 0.10, 'colors' => ['#436D51', '#E8B94D', '#FFFCF6']],
                        ],
                    ],
                ],
            ],
            [
                'sku' => 'HBI-SLI-001',
                'name' => 'Tala Sling',
                'slug' => 'tala-sling',
                'category' => 'Sling',
                'weaver' => 'lorna-catanduanes',
                'fiber' => 'abaca',
                'technique' => 'Handloom weaving',
                'story' => SampleContent::prose(<<<'TXT'
                    Lorna weaves the Tala Sling on a handloom in Catanduanes, the Abaca Capital
                    of the Philippines. The abaca is stripped from the outer layer of the plant's
                    leafsheath and dried before it reaches the loom, where the dark brown, cream
                    and indigo stripes are woven into the rust-red cloth.
                    TXT),
                'description' => 'A compact crossbody sling in rust-red abaca, woven with stripes '
                    . 'of dark brown, cream and indigo, on a tan strap.',
                'materials' => 'Abaca fiber, abaca strap, cotton lining',
                'place_of_make' => 'Handwoven in the Philippines',
                'price_centavos' => 125000,
                'stock' => 18,
                'low_stock_threshold' => 4,
                'dimensions' => ['width' => 30, 'height' => 22, 'depth' => 8],
                'three_config' => [
                    'shape' => 'sling',
                    'dimensions' => ['width' => 30, 'height' => 22, 'depth' => 8],
                    'colors' => [
                        'body' => '#A8462C', 'trim' => '#B08F62', 'lining' => '#F7EFD8',
                        'handle' => '#A8462C',
                    ],
                    'handle_style' => 'top_handle',
                    'material' => 'abaca',
                    'lining' => 'cotton',
                    'pockets' => ['interior_slip'],
                    'pattern' => [
                        'kind' => 'stripes',
                        'period' => 5.3,
                        'widths' => [0.368, 0.105, 0.079, 0.263, 0.079, 0.105],
                        'colors' => ['#A8462C', '#352820', '#FFFCF6', '#426A94', '#FFFCF6', '#352820'],
                        'lines' => 0.55,
                    ],
                ],
            ],
            [
                'sku' => 'HBI-CLU-001',
                'name' => 'Maya Clutch',
                'slug' => 'maya-clutch',
                'category' => 'Clutch',
                'weaver' => 'carmen-luisiana',
                'fiber' => 'pandan',
                'technique' => 'Pattern plaiting',
                'story' => SampleContent::prose(<<<'TXT'
                    Carmen plaits the Maya Clutch in Luisiana, Laguna, a town that weaves bayong
                    and banig from pandan. The leaves are stripped by hand and sun-dried, and the
                    indigo diamond motif is plaited into the golden body strip by strip rather
                    than painted on.
                    TXT),
                'description' => 'A slim pandan clutch in golden yellow with an indigo diamond motif, '
                    . 'cream accents and a dark edge binding.',
                'materials' => 'Pandan leaves, cotton backing, magnetic closure',
                'place_of_make' => 'Handwoven in the Philippines',
                'price_centavos' => 98000,
                'stock' => 22,
                'low_stock_threshold' => 5,
                'dimensions' => ['width' => 26, 'height' => 16, 'depth' => 3],
                'three_config' => [
                    'shape' => 'clutch',
                    'dimensions' => ['width' => 26, 'height' => 16, 'depth' => 3],
                    'colors' => [
                        'body' => '#E8B94D', 'trim' => '#426A94', 'lining' => '#F7EFD8', 'binding' => '#352820',
                    ],
                    'handle_style' => 'none',
                    'material' => 'pandan',
                    'lining' => 'cotton',
                    'pockets' => ['back_slip'],
                    'pattern' => [
                        'kind' => 'pixel',
                        'tile' => 8.0,
                        'grid' => 11,
                        'base' => '#E8B94D',
                        'motif' => '#426A94',
                        'accent' => '#FFFCF6',
                    ],
                ],
            ],
        ];
    }
}
