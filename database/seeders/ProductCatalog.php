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
 *
 * description_fil and story_fil are the Filipino texts shown when the
 * storefront is in Filipino (R33).
 */
final class ProductCatalog
{
    /**
     * @return list<array{
     *     sku: string, slug: string, name: string, category: string, weaver: string,
     *     fiber: string, technique: string, story: string, story_fil: string,
     *     description: string, description_fil: string, materials: string, place_of_make: string,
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
                'story_fil' => SampleContent::prose(<<<'TXT'
                    Nilala ni Manang Elena ang Lakapati Buslo sa Bolinao, Pangasinan, mula sa
                    murang dahon ng buri na pinipitas bago pa bumuka. Nililinis ang mga dahon,
                    pinakukuluan para pumusyaw, hinuhugasan at ibinibilad hanggang maputla at
                    malambot, saka hinahati sa malalapad at pantay na hibla para sa matibay na bag.

                    Si Lakapati ay diyos ng pagkamayabong at pagsasaka sa sinaunang paniniwala ng
                    mga Tagalog, at ang buslo ay basket. Ang habing parang dama, isang ibabaw at
                    isang ilalim, ang nagbibigay ng matatag na gilid sa pinakamaluwang na bag ng
                    koleksiyon kahit puno ng pinamalengke.
                    TXT),
                'description' => 'The roomiest bag in the collection: a buri tote in a two-tone checker with '
                    . 'mosaic bands of rust, gold, green and blue, for market days, errands, school, work and the beach.',
                'description_fil' => 'Ang pinakamaluwang na bag sa koleksiyon: tote na buri sa dalawang kulay na habing '
                    . 'parang dama, may mga guhit na mosaic na pulang-kalawang, ginto, berde at asul, pampalengke, '
                    . 'panlakad, pang-eskuwela, pantrabaho at pang-beach.',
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
                'story_fil' => SampleContent::prose(<<<'TXT'
                    Nilala ni Aling Rosa ang Habagat Tampipi sa Basey, Samar, na kilala bilang
                    banig capital ng Pilipinas, mula sa mga tangkay ng tikog na binunot nang
                    mano-mano, ibinilad, kinulayan at pinatag. Ang pinong habing parang dama at ang
                    mga guhit na berde, ginto at krema ay mula sa parehong tradisyon ng paglala ng
                    makukulay na banig ng Basey.

                    Ang habagat ay ang hanging monsoon mula sa timog-kanluran, at ang tampipi ay
                    habing lalagyan, kadalasang parihaba, na dating ginagamit ng mga Pilipino
                    bilang maleta ng damit at iba pang gamit.
                    TXT),
                'description' => 'A structured tikog satchel with a single top handle and green, gold and cream '
                    . 'mosaic bands, sized for a small tablet, an A5 notebook, a phone and a wallet.',
                'description_fil' => 'Satchel na tikog na may maayos na hugis, iisang hawakan sa itaas at mga guhit na '
                    . 'mosaic na berde, ginto at krema; kasya ang maliit na tablet, A5 na notebook, cellphone at pitaka.',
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
                'story_fil' => SampleContent::prose(<<<'TXT'
                    Nilala ni Ate Maricel ang Tala Kalupi sa Luisiana, Laguna, kung saan may
                    salita ang mga manghahabi para sa bawat hakbang: pananagpas, ang pagkuha ng
                    mga dahon; paghihininik, ang pag-aalis ng matinik na gilid; paglilinas, ang
                    paghahati sa mga hibla; at pagyuyupi, ang pagpapatag sa mga ito sa ilalim ng
                    mabigat na trosong panggulong hanggang lumambot. Paglala ang mismong
                    paghahabi, at isa-isang isinasalit sa pulang-kalawang na katawan ang mga guhit
                    na maitim na kayumanggi, krema at indigo.

                    Ang tala ay bituin, at ang kalupi ay pitaka o lalagyan ng pera.
                    TXT),
                'description' => 'A compact pandan crossbody sling in rust red with stripes of dark brown, cream '
                    . 'and indigo, on a tan strap, for commuting, travel and hands-free weekends.',
                'description_fil' => 'Compact na crossbody sling na pandan sa pulang-kalawang, may mga guhit na maitim '
                    . 'na kayumanggi, krema at indigo at tan na strap, pang-commute, pambiyahe at para sa mga weekend '
                    . 'na malaya ang kamay.',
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
                'story_fil' => SampleContent::prose(<<<'TXT'
                    Hinabi ni Nanay Lourdes ang Mayari Pitaka sa habihang de-kamay sa Albay, sa
                    Bicol. Hinihimay ang abaka mula sa panlabas na suson ng bawat balot ng puno,
                    kinakayod sa ilalim ng talim para luminis at pinatutuyo, saka pinagdudugtong
                    para maging mahabang sinulid sa habihan. Doon hinahabi mismo sa gintong tela ang
                    diyamanteng indigo sa halip na ipinipinta.

                    Si Mayari ang diyosa ng buwan sa mitolohiyang Tagalog, at ang pitaka ay
                    lalagyan ng pera. Bagay ang tibay at likas na kinang ng abaka sa isang manipis
                    na piraso para sa mas pormal na okasyon.
                    TXT),
                'description' => 'A slim abaca clutch in golden yellow with an indigo diamond motif, cream accents '
                    . 'and a dark edge binding, for dinners, parties, weddings and Filipiniana.',
                'description_fil' => 'Manipis na clutch na abaka sa gintong dilaw, may disenyong diyamanteng indigo, '
                    . 'kremang palamuti at maitim na gilid, pang-hapunan, party, kasal at Filipiniana.',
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
