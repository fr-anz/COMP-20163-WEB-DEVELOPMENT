import { Link, usePage } from '@inertiajs/react';
import type { CSSProperties } from 'react';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Article, Meta, ProductSummary, SharedProps } from '@/types';

type Props = {
    meta: Meta;
    featuredProducts: ProductSummary[];
    materialsSeen: Record<string, { slug: string; name: string } | null>;
    total: number;
    articles: Article[];
};

const IMG = '/assets/img/v3';

/** Position in 1440 px design pixels; see .v3-art in habi-v3.css. */
const at = (x: number, y: number, w: number, h: number, extra: Record<string, number> = {}) =>
    ({ '--x': x, '--y': y, '--w': w, '--h': h, ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [`--${k}`, v])) }) as CSSProperties;

// Hero collage behind the white panel (grayscale, under a 90% white veil).
const COLLAGE: { src: string; box: [number, number, number, number]; flip?: boolean }[] = [
    { src: 'hero-collage-1', box: [835, -5, 764, 509] },
    { src: 'hero-collage-2', box: [0, 0, 431, 324] },
    { src: 'hero-collage-3', box: [0, 310, 413, 310] },
    { src: 'hero-collage-4', box: [431, -5, 341, 256] },
    { src: 'hero-collage-1', box: [624, 504, 816, 544] },
    { src: 'hero-collage-5', box: [717, 376, 324, 407] },
    { src: 'hero-collage-6', box: [772, 176, 139, 200], flip: true },
    { src: 'hero-collage-7', box: [-17, 579, 670, 444] },
    { src: 'hero-collage-7', box: [431, 250, 341, 226] },
    { src: 'hero-collage-8', box: [350, 324, 367, 262] },
    { src: 'hero-collage-9', box: [772, 0, 141, 176] },
];

// The four framed words around the bag: card box and label offset.
const CARDS: { key: string; box: [number, number, number, number]; label: [number, number] }[] = [
    { key: 'fiber', box: [81, 162, 350, 262], label: [11, 171] },
    { key: 'local', box: [913, 162, 354, 217], label: [160, 125] },
    { key: 'craft', box: [207, 548, 215, 251], label: [28, 0] },
    { key: 'artist', box: [1032, 455, 317, 398], label: [22, -3] },
];

// Meet the weavers: an orange textured panel behind each offset photo.
const WEAVER_PHOTOS: { back: string; backBox: [number, number, number, number]; photo: string; box: [number, number, number, number]; focus?: string }[] = [
    { back: 'texture-orange-5', backBox: [63, 143, 474, 266], photo: 'weavers-photo-2', box: [104, 51, 466, 309] },
    { back: 'texture-orange-4', backBox: [664, 0, 267, 401], photo: 'weavers-photo-1', box: [619, 45, 267, 401] },
    { back: 'texture-orange-3', backBox: [980, 88, 371, 281], photo: 'weavers-photo-3', box: [1016, 42, 371, 281] },
    { back: 'texture-orange-2', backBox: [300, 446, 283, 356], photo: 'weavers-photo-4', box: [262, 486, 283, 356] },
    { back: 'texture-orange-1', backBox: [619, 528, 507, 314], photo: 'weavers-photo-5', box: [664, 486, 507, 314], focus: '50% 17%' },
];

// Materials and origin: artwork id (as in StorefrontController::MATERIAL_FIBERS),
// its fiber, the two faded side swatches and the two tilted chips.
const MATERIALS: { id: string; fiber: string; sides: [string, string]; chips: { src: string; style: CSSProperties }[] }[] = [
    {
        id: 'fiber',
        fiber: 'tikog',
        sides: ['loom', 'strip'],
        chips: [
            { src: 'chip-1', style: { right: '2%', top: '106%', width: '12.5%', aspectRatio: '180 / 128', borderRadius: 16, transform: 'rotate(7.9deg)' } },
            { src: 'chip-2', style: { left: '4%', top: '125%', width: '14.7%', aspectRatio: '212 / 203', borderRadius: 28, transform: 'rotate(-9.92deg)' } },
        ],
    },
    {
        id: 'strip',
        fiber: 'buri',
        sides: ['fiber', 'yarn'],
        chips: [
            { src: 'chip-3', style: { left: '6%', top: '108%', width: '12.4%', aspectRatio: '179 / 238', borderRadius: 39, transform: 'rotate(-11.28deg)' } },
            { src: 'texture-orange-2', style: { right: '3%', top: '120%', width: '14%', aspectRatio: '201 / 252', borderRadius: 25, transform: 'rotate(16.25deg)' } },
        ],
    },
    {
        id: 'yarn',
        fiber: 'pandan',
        sides: ['strip', 'loom'],
        chips: [
            { src: 'chip-4', style: { left: '5%', top: '118%', width: '21%', aspectRatio: '303 / 216', borderRadius: 35, transform: 'rotate(-14.02deg)' } },
            { src: 'texture-orange-1', style: { right: '3%', top: '104%', width: '15.2%', aspectRatio: '1', borderRadius: 32, transform: 'rotate(13.17deg)' } },
        ],
    },
    {
        id: 'loom',
        fiber: 'abaca',
        sides: ['yarn', 'fiber'],
        chips: [{ src: 'texture-orange-3', style: { right: '3%', top: '98%', width: '21%', aspectRatio: '305 / 231', borderRadius: 41, transform: 'rotate(14.12deg)' } }],
    },
];

const WAVES = ['band-wave-1', 'band-wave-2', 'band-wave-3', 'band-wave-2'];

/**
 * Habi home (R1), Figma HABI v3: hero, meet the weavers, materials and
 * origin, the bags, the Heritage Journal and the closing call to the
 * collection. Copy and products come from the catalog; artwork is static.
 */
export default function Home({ meta, featuredProducts, materialsSeen, articles }: Props) {
    const { t } = useT();
    const { appName } = usePage<SharedProps>().props;

    return (
        <StorefrontLayout meta={meta} activeNav="discover">
            <div className="v3 v3-home">
                <section className="v3-hero" aria-labelledby="hero-h">
                    <div className="v3-hero__canvas" aria-hidden="true">
                        <div className="v3-hero__collage">
                            {COLLAGE.map((item, index) => (
                                <img key={index} className={`v3-art${item.flip ? ' is-flipped' : ''}`} style={at(...item.box)} src={`${IMG}/${item.src}.webp`} alt="" decoding="async" />
                            ))}
                            <div className="v3-hero__veil" />
                            {CARDS.map((card) => (
                                <div key={card.key} className="v3-art v3-hero__card" style={at(...card.box, { lx: card.label[0], ly: card.label[1] })}>
                                    <img src={`${IMG}/hero-card-${card.key}.webp`} alt="" decoding="async" />
                                    <span>{t(`home.card.${card.key}`)}</span>
                                </div>
                            ))}
                        </div>
                        <img className="v3-art" style={at(539, 778, 377, 158)} src={`${IMG}/hero-glow.svg`} alt="" />
                        <img className="v3-art v3-hero__bag" style={at(393, 200, 654, 654)} src={`${IMG}/hero-bag.webp`} alt="" fetchPriority="high" />
                        <img className="v3-art" style={at(0, 639, 1440, 916)} src={`${IMG}/hero-weave-bottom.webp`} alt="" decoding="async" />
                        <img className="v3-art" style={at(0, 0, 1440, 303)} src={`${IMG}/hero-weave-top.webp`} alt="" decoding="async" />
                        <span className="v3-hero__giant">{appName}</span>
                        <img className="v3-art" style={at(-4, 956, 1447, 599)} src={`${IMG}/hero-white-fade.webp`} alt="" decoding="async" />
                        <span className="v3-hero__logo v3-gradient-text">{appName}</span>
                    </div>
                    <h1 id="hero-h" className="v3-hero__title v3-gradient-text">
                        {t('home.hero')}
                    </h1>
                </section>

                <section className="v3-weavers" aria-labelledby="weavers-h">
                    <h2 id="weavers-h" className="v3-heading" style={{ '--shift': 50 } as CSSProperties}>
                        <span className="v3-heading__script v3-gradient-text">{t('home.weavers_script')}</span>
                        <span className="v3-heading__main v3-gradient-text">{t('home.weavers_heading')}</span>
                    </h2>
                    <div className="v3-weavers__collage">
                        {WEAVER_PHOTOS.flatMap((item, index) => [
                            <img key={`b${index}`} className="v3-art is-back" style={at(...item.backBox)} src={`${IMG}/${item.back}.webp`} alt="" loading="lazy" decoding="async" />,
                            <img key={`p${index}`} className="v3-art" style={{ ...at(...item.box), objectPosition: item.focus }} src={`${IMG}/${item.photo}.webp`} alt="" loading="lazy" decoding="async" />,
                        ])}
                    </div>
                    <div className="v3-weavers__action">
                        <Link href="/weavers" className="v3-pill">
                            {t('home.weavers_all')}
                        </Link>
                    </div>
                </section>

                <section id="materials" className="v3-materials" aria-labelledby="mat-h">
                    <div className="v3-materials__strips" aria-hidden="true">
                        <img src={`${IMG}/texture-orange-4.webp`} alt="" style={{ left: 'calc(35 * var(--u))', width: 'calc(504 * var(--u))' }} loading="lazy" />
                        <img src={`${IMG}/texture-orange-3.webp`} alt="" style={{ left: 'calc(1017 * var(--u))', width: 'calc(475 * var(--u))' }} loading="lazy" />
                    </div>
                    <h2 id="mat-h" className="v3-heading" style={{ '--shift': 30 } as CSSProperties}>
                        <span className="v3-heading__script v3-gradient-text">{t('home.materials_script')}</span>
                        <span className="v3-heading__main v3-gradient-text">{t('home.materials_heading')}</span>
                    </h2>
                    {MATERIALS.map((material, index) => {
                        const seen = materialsSeen[material.id];
                        return (
                            <article key={material.id} className="v3-band" aria-labelledby={`material-${material.id}`}>
                                <img className="v3-band__wave" src={`${IMG}/${WAVES[index]}.svg`} alt="" aria-hidden="true" loading="lazy" />
                                <div className="v3-band__frame">
                                    <img className="v3-band__side v3-band__side--left" src={`${IMG}/material-${material.sides[0]}.webp`} alt="" loading="lazy" decoding="async" />
                                    <img className="v3-band__main" src={`${IMG}/material-${material.id}.webp`} alt="" loading="lazy" decoding="async" />
                                    <img className="v3-band__side v3-band__side--right" src={`${IMG}/material-${material.sides[1]}.webp`} alt="" loading="lazy" decoding="async" />
                                    {material.chips.map((chip) => (
                                        <img key={chip.src} className="v3-band__chip" style={chip.style} src={`${IMG}/${chip.src}.webp`} alt="" loading="lazy" decoding="async" />
                                    ))}
                                </div>
                                {seen && (
                                    <Link href={`/product/${seen.slug}`} className="v3-pill v3-band__action">
                                        {t('home.view_product', { name: seen.name })}
                                    </Link>
                                )}
                                <h3 id={`material-${material.id}`} className="v3-band__name v3-gradient-text">
                                    {t(`fiber.${material.fiber}`)}
                                </h3>
                                <p className="v3-band__line">{t(`home.material.${material.fiber}`)}</p>
                            </article>
                        );
                    })}
                </section>

                {featuredProducts.length > 0 && (
                    <section className="v3-bags" aria-labelledby="bags-h">
                        <img className="v3-bags__glow" src={`${IMG}/band-glow-last.svg`} alt="" aria-hidden="true" loading="lazy" />
                        <h2 id="bags-h" className="v3-bags__heading v3-gradient-text">
                            {t('home.bag_heading')}
                        </h2>
                        <ul className="v3-bags__list">
                            {featuredProducts.map((product, index) => (
                                <li key={product.id} className={`v3-bag${index % 2 === 1 ? ' v3-bag--flip' : ''}`}>
                                    <div className="v3-bag__media" aria-hidden="true">
                                        <span className="v3-bag__tile">
                                            <img src={`${IMG}/${index % 2 === 1 ? 'bag-tile-right' : 'bag-tile-left'}.webp`} alt="" loading="lazy" decoding="async" />
                                        </span>
                                        <img className="v3-bag__photo" src={product.image_path} alt="" loading="lazy" decoding="async" />
                                    </div>
                                    <div className="v3-bag__text">
                                        <h3 className="v3-bag__name">{product.name}</h3>
                                        <p className="v3-bag__price">
                                            <span className="sr-only">{t('product.price_label')} </span>
                                            {money(product.price_centavos)}
                                        </p>
                                        <Link href={`/product/${product.slug}`} className="v3-pill" aria-label={t('home.story_of', { name: product.name })}>
                                            {t('home.check_story')}
                                        </Link>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                {articles.length > 0 && (
                    <section className="v3-journal" aria-labelledby="journal-h">
                        <h2 id="journal-h" className="v3-journal__head">
                            <span className="v3-journal__from">{t('home.journal_script')}</span>
                            <span className="v3-journal__title">
                                <span className="v3-gradient-text">{t('home.journal_heading')}</span>
                            </span>
                        </h2>
                        <ul className="v3-journal__cards">
                            {articles.map((article, index) => (
                                <li key={article.slug} className="v3-journal-card">
                                    <img
                                        className="v3-journal-card__cover"
                                        src={article.cover_path ?? `${IMG}/journal-cover-${(index % 2) + 1}.webp`}
                                        alt=""
                                        loading="lazy"
                                        decoding="async"
                                    />
                                    {article.published_label && <p className="v3-journal-card__date">{article.published_label}</p>}
                                    <h3 className="v3-journal-card__title">{article.title}</h3>
                                    <p className="v3-journal-card__excerpt">{article.excerpt}</p>
                                    <Link href={`/journal/${article.slug}`} className="v3-pill" aria-label={t('home.read_article', { title: article.title })}>
                                        {t('home.read_this')}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <div className="v3-journal__all">
                            <Link href="/journal" className="v3-pill v3-pill--light">
                                {t('home.journal_all')}
                            </Link>
                        </div>
                    </section>
                )}

                <section className="v3-finale" aria-labelledby="cta-h">
                    <img className="v3-finale__tile v3-finale__tile--left" src={`${IMG}/bag-tile-left.webp`} alt="" aria-hidden="true" loading="lazy" />
                    <img className="v3-finale__tile v3-finale__tile--right" src={`${IMG}/bag-tile-right.webp`} alt="" aria-hidden="true" loading="lazy" />
                    <h2 id="cta-h" className="v3-finale__title v3-gradient-text">
                        {t('home.finale_line1')}
                        <br />
                        {t('home.finale_line2')}
                    </h2>
                    <Link href="/products" className="v3-pill">
                        {t('home.shop')}
                    </Link>
                </section>
            </div>
        </StorefrontLayout>
    );
}
