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
                'slug' => 'lakapati-buslo',
                'name' => 'Lakapati Buslo',
                'category' => 'Tote',
                'weaver' => 'elena-bolinao',
                'fiber' => 'buri',
                'technique' => 'Checker plaiting',
                'story' => SampleContent::prose(<<<'TXT'
                    Manang Elena plaits the Lakapati Buslo in Bolinao, Pangasinan, from young buri
                    leaves gathered before they open. The leaflets are cleaned, boiled to lighten
                    them, washed and dried in the sun until pale and flexible, then cut into broad
                    strips of an even width for a sturdy bag.

                    Lakapati is a deity of fertility and farming in old Tagalog belief, and buslo
                    means a basket. The over-one, under-one checker gives the roomiest bag in the
                    collection firm sides for a full market load.
                    TXT),
                'description' => 'The roomiest bag in the collection: a buri tote in a two-tone checker with '
                    . 'mosaic bands of rust, gold, green and blue, for market days, errands, school, work and the beach.',
                'materials' => 'Buri palm strips, cotton lining',
                'place_of_make' => 'Handwoven in the Philippines',
                'price_centavos' => 165000,
                'stock' => 12,
                'low_stock_threshold' => 3,
                'dimensions' => ['width' => 33, 'height' => 29, 'depth' => 10],
                'three_config' => [
                    'shape' => 'tote',
                    'dimensions' => ['width' => 33, 'height' => 29, 'depth' => 10],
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
                'slug' => 'habagat-tampipi',
                'name' => 'Habagat Tampipi',
                'category' => 'Satchel',
                'weaver' => 'rosa-basey',
                'fiber' => 'tikog',
                'technique' => 'Banig plaiting',
                'story' => SampleContent::prose(<<<'TXT'
                    Aling Rosa plaits the Habagat Tampipi in Basey, Samar, known as the banig
                    capital of the Philippines, from tikog stalks that are pulled by hand, dried in
                    the sun, dyed and pressed flat. The fine checker and the green, gold and cream
                    bands come from the same plaiting tradition as Basey's patterned mats.

                    Habagat is the southwest monsoon, and a tampipi is a woven case, usually
                    rectangular, that Filipinos once used as luggage for clothes and belongings.
                    TXT),
                'description' => 'A structured tikog satchel with a single top handle and green, gold and cream '
                    . 'mosaic bands, sized for a small tablet, an A5 notebook, a phone and a wallet.',
                'materials' => 'Tikog grass, brass-style hardware, cotton twill lining',
                'place_of_make' => 'Handwoven in the Philippines',
                'price_centavos' => 285000,
                'stock' => 6,
                'low_stock_threshold' => 3,
                'dimensions' => ['width' => 30, 'height' => 22, 'depth' => 10],
                'three_config' => [
                    'shape' => 'satchel',
                    'dimensions' => ['width' => 30, 'height' => 22, 'depth' => 10],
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
                'name' => 'Tala Kalupi',
                'slug' => 'tala-kalupi',
                'category' => 'Sling',
                'weaver' => 'maricel-luisiana',
                'fiber' => 'pandan',
                'technique' => 'Pattern plaiting',
                'story' => SampleContent::prose(<<<'TXT'
                    Ate Maricel plaits the Tala Kalupi in Luisiana, Laguna, where weavers have a
                    word for each step: pananagpas, gathering the leaves; paghihininik, removing
                    the thorny edges; paglilinas, cutting the strips; and pagyuyupi, pressing them
                    flat under a heavy log roller until they are soft. Paglala is the weaving
                    itself, and the dark brown, cream and indigo stripes are plaited into the
                    rust-red body strip by strip.

                    Tala means star, and kalupi is a purse or wallet.
                    TXT),
                'description' => 'A compact pandan crossbody sling in rust red with stripes of dark brown, cream '
                    . 'and indigo, on a tan strap, for commuting, travel and hands-free weekends.',
                'materials' => 'Pandan leaves, woven strap, cotton lining',
                'place_of_make' => 'Handwoven in the Philippines',
                'price_centavos' => 125000,
                'stock' => 18,
                'low_stock_threshold' => 4,
                'dimensions' => ['width' => 26, 'height' => 16, 'depth' => 7],
                'three_config' => [
                    'shape' => 'sling',
                    'dimensions' => ['width' => 26, 'height' => 16, 'depth' => 7],
                    'colors' => [
                        'body' => '#A8462C', 'trim' => '#B08F62', 'lining' => '#F7EFD8',
                        'handle' => '#A8462C',
                    ],
                    'handle_style' => 'top_handle',
                    'material' => 'pandan',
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
                'name' => 'Mayari Pitaka',
                'slug' => 'mayari-pitaka',
                'category' => 'Clutch',
                'weaver' => 'lourdes-albay',
                'fiber' => 'abaca',
                'technique' => 'Handloom weaving',
                'story' => SampleContent::prose(<<<'TXT'
                    Nanay Lourdes weaves the Mayari Pitaka on a handloom in Albay, in Bicol. The
                    abaca is stripped from the outer layer of each leaf sheath, scraped clean under
                    a blade and dried, then joined into long threads for the loom, where the indigo
                    diamond motif is woven into the golden cloth rather than painted on.

                    Mayari is the moon deity in Tagalog mythology, and pitaka means a wallet or
                    purse. Abaca's strength and natural sheen suit a slim piece for dressier
                    occasions.
                    TXT),
                'description' => 'A slim abaca clutch in golden yellow with an indigo diamond motif, cream accents '
                    . 'and a dark edge binding, for dinners, parties, weddings and Filipiniana.',
                'materials' => 'Abaca fiber, cotton backing, magnetic closure',
                'place_of_make' => 'Handwoven in the Philippines',
                'price_centavos' => 98000,
                'stock' => 22,
                'low_stock_threshold' => 5,
                'dimensions' => ['width' => 27, 'height' => 16, 'depth' => 3],
                'three_config' => [
                    'shape' => 'clutch',
                    'dimensions' => ['width' => 27, 'height' => 16, 'depth' => 3],
                    'colors' => [
                        'body' => '#E8B94D', 'trim' => '#426A94', 'lining' => '#F7EFD8', 'binding' => '#352820',
                    ],
                    'handle_style' => 'none',
                    'material' => 'abaca',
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
