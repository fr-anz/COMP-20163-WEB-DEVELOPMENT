import { Link } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import Icon from '@/components/Icon';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { startStoryMotion } from '@/lib/storyMotion';
import type { Meta, ProductSummary } from '@/types';

type Props = {
    meta: Meta;
    featuredProducts: ProductSummary[];
    materialsSeen: Record<string, { slug: string; name: string } | null>;
    total: number;
};

const MATERIALS = [
    { id: 'strip', fiber: 'buri' },
    { id: 'fiber', fiber: 'tikog' },
    { id: 'yarn', fiber: 'pandan' },
    { id: 'loom', fiber: 'abaca' },
];

// Loom diagram: 7 warp and 7 weft strands on a 64-unit pitch. The centre
// warp is the story thread's yellow, so the thread becomes its lead.
const CELLS = 7;
const LEAD = 3;
const THREAD = '#E8B94D';
const WARP = ['#C9A877', '#B08F62'];
const WEFT = ['#6D5A4B', '#8C7764'];
const ACCENT: Record<number, string> = { 0: '#426A94', 2: '#A8462C', 4: '#436D51' };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const style = (i: number) => ({ '--i': i }) as React.CSSProperties;

/**
 * Habi discovery story (R1): opening, the weave (sticky loom in three
 * steps), four materials, the bag, and the finale into the catalog. Motion
 * is progressive; see lib/storyMotion.ts.
 */
export default function Home({ meta, featuredProducts, materialsSeen, total }: Props) {
    const { t, tn } = useT();
    const story = useRef<HTMLDivElement>(null);

    useEffect(() => (story.current ? startStoryMotion(story.current) : undefined), []);

    const [featured, ...more] = featuredProducts;

    return (
        <StorefrontLayout meta={meta} activeNav="discover">
            <div className="story" data-story data-tone="dark" ref={story}>
                <svg className="story-thread" aria-hidden="true" focusable="false" data-story-thread>
                    <path />
                </svg>
                <section className="story-open" aria-labelledby="hero-h" data-tone="dark">
                    <svg className="story-open__strands" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
                        <path className="story-strand story-strand--yellow" pathLength={1} d="M-60 470 C 260 380, 560 560, 1260 410" />
                        <path className="story-strand story-strand--blue" pathLength={1} d="M880 -60 C 820 220, 940 430, 860 760" />
                        <path className="story-strand story-strand--green" pathLength={1} d="M-60 610 C 420 650, 820 540, 1260 620" />
                    </svg>
                    <div className="story-open__inner">
                        <h1 id="hero-h" className="story-open__title">
                            <span className="story-line">
                                <span>{t('home.hero_line1')}</span>
                            </span>
                            <span className="story-line">
                                <span>{t('home.hero_line2')}</span>
                            </span>
                        </h1>
                    </div>
                    <a href="#craft" className="story-open__cue" data-thread="start">
                        <span>{t('home.scroll')}</span>
                        <Icon name="arrow-down" size={20} />
                    </a>
                </section>

                <section id="craft" className="story-weave" aria-labelledby="weave-h" data-story-weave data-step="2" data-tone="page" data-thread="feed">
                    <h2 id="weave-h" className="sr-only">
                        {t('home.weave_heading')}
                    </h2>
                    <div className="story-weave__stage">
                        <ol className="story-weave__steps">
                            {['home.weave_step1', 'home.weave_step2', 'home.weave_step3'].map((key, index) => (
                                <li key={key} className="story-weave__step" data-weave-step={index}>
                                    <p>{t(key)}</p>
                                </li>
                            ))}
                        </ol>
                        <svg className="story-loom" viewBox="0 0 448 448" aria-hidden="true" focusable="false">
                            <g className="story-loom__warp">
                                {range(CELLS).map((i) => (
                                    <rect key={i} x={12 + i * 64} y={0} width={40} height={448} fill={i === LEAD ? THREAD : WARP[i % 2]} data-lead={i === LEAD ? '' : undefined} style={style(i)} />
                                ))}
                            </g>
                            <g className="story-loom__weft">
                                {range(CELLS).map((j) => (
                                    <rect key={j} x={0} y={12 + j * 64} width={448} height={40} fill={WEFT[j % 2]} style={style(j)} />
                                ))}
                            </g>
                            <g className="story-loom__over">
                                {range(CELLS).flatMap((j) =>
                                    range(CELLS)
                                        .filter((i) => (i + j) % 2 === 0)
                                        .map((i) => <rect key={`${i}-${j}`} x={12 + i * 64} y={12 + j * 64} width={40} height={40} fill={i === LEAD ? THREAD : WARP[i % 2]} style={style(j)} />),
                                )}
                            </g>
                            <g className="story-loom__pattern">
                                {range(CELLS).flatMap((j) =>
                                    range(CELLS)
                                        .filter((i) => ACCENT[(i - j + CELLS) % CELLS] !== undefined)
                                        .map((i) => <rect key={`${i}-${j}`} x={12 + i * 64} y={12 + j * 64} width={40} height={40} fill={ACCENT[(i - j + CELLS) % CELLS]} style={style(i + j)} />),
                                )}
                            </g>
                        </svg>
                    </div>
                </section>

                <section id="materials" className="story-materials" aria-labelledby="mat-h" data-tone="page">
                    <h2 id="mat-h" className="story-heading" data-reveal data-thread="center">
                        {t('home.materials_heading')}
                    </h2>
                    {MATERIALS.map((material) => {
                        const seen = materialsSeen[material.id];
                        return (
                            <article key={material.id} className="story-material" aria-labelledby={`material-${material.id}`} data-thread="gap">
                                <div className="story-material__media" data-reveal="wipe">
                                    <img src={`/assets/img/reference/material-${material.id}.svg`} alt="" loading="lazy" decoding="async" />
                                </div>
                                <div className="story-material__text" data-reveal>
                                    <h3 id={`material-${material.id}`} className="story-material__name">
                                        {t(`fiber.${material.fiber}`)}
                                    </h3>
                                    <p className="story-material__line">{t(`home.material.${material.fiber}`)}</p>
                                    {seen && (
                                        <Link href={`/product/${seen.slug}`} className="story-link">
                                            {seen.name} <Icon name="arrow-right" size={18} />
                                        </Link>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </section>

                {featured && (
                    <section className="story-bag" aria-labelledby="bag-h" data-tone="inset">
                        <h2 id="bag-h" className="story-heading" data-reveal data-thread="center">
                            {t('home.bag_heading')}
                        </h2>
                        <Link href={`/product/${featured.slug}`} className="story-bag__lead" data-thread="gap">
                            <span className="story-bag__frame" data-reveal="wipe">
                                <img src={featured.image_path} alt="" width="480" height="600" loading="lazy" decoding="async" />
                            </span>
                            <span className="story-bag__caption" data-reveal>
                                <span className="story-bag__name">{featured.name}</span>
                                <span className="story-bag__price">
                                    <span className="sr-only">{t('product.price_label')} </span>
                                    {money(featured.price_centavos)}
                                </span>
                                <span className="btn btn--primary btn--lg">
                                    {t('home.view_bag')} <Icon name="arrow-right" size={20} />
                                </span>
                            </span>
                        </Link>
                        {more.length > 0 && (
                            <ul className="story-bag__more" data-thread="gap">
                                {more.map((product) => (
                                    <li key={product.id} data-reveal>
                                        <Link href={`/product/${product.slug}`} className="story-bag__card">
                                            <span className="story-bag__frame story-bag__frame--small">
                                                <img src={product.image_path} alt="" width="480" height="600" loading="lazy" decoding="async" />
                                            </span>
                                            <span className="story-bag__card-name">{product.name}</span>
                                            <span className="story-bag__card-price">
                                                <span className="sr-only">{t('product.price_label')} </span>
                                                {money(product.price_centavos)}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}

                <section className="story-finale" aria-labelledby="cta-h" data-tone="dark" data-thread="end">
                    <img className="story-finale__pattern" src="/assets/img/reference/cta-pattern.svg" alt="" aria-hidden="true" />
                    <div className="story-finale__inner" data-reveal>
                        <h2 id="cta-h" className="story-finale__title">
                            {tn('home.finale_count', total)}
                            <br />
                            {t('home.finale_line')}
                        </h2>
                        <Link href="/products" className="btn btn--lg story-finale__action">
                            {t('home.shop')} <Icon name="arrow-right" size={20} />
                        </Link>
                    </div>
                </section>
            </div>
        </StorefrontLayout>
    );
}
