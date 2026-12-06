import { Link } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import Breadcrumb from '@/components/Breadcrumb';
import { Paragraphs } from '@/components/Content';
import Icon from '@/components/Icon';
import StockChip from '@/components/StockChip';
import { weaverPhoto } from '@/components/WeaverPortrait';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { addToBag, useCartBusy } from '@/lib/cart';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useMediaQuery } from '@/lib/useMediaQuery';
import ProductViewer, { WIDE_QUERY, type ViewMode } from '@/components/ProductViewer';
import type { Meta, ProductDetail } from '@/types';

type Props = {
    meta: Meta;
    product: ProductDetail;
    primaryImage: string;
    shippingRates: { region: string; label: string; fee_centavos: number }[];
    freeShippingAbove: number;
};

/**
 * Product detail (R3–R7, R29), Figma HABI v3: gallery, the 3D viewer with
 * Peek inside, price and stock, add to bag with a quantity stepper,
 * materials, dimensions and shipping rates, then the museum-style story
 * (weaver card and the story of this piece).
 */
export default function Product({ meta, product, primaryImage, shippingRates, freeShippingAbove }: Props) {
    const { t } = useT();
    const [image, setImage] = useState(0);
    const [quantity, setQuantity] = useState(1);
    const [draft, setDraft] = useState('1');
    useEffect(() => setDraft(String(quantity)), [quantity]);
    // The add button shows it is working while the bag change is in flight (cart changes go
    // one at a time, R7), instead of silently ignoring a second press.
    const cartBusy = useCartBusy();
    const [adding, setAdding] = useState(false);
    useEffect(() => {
        if (!cartBusy) {
            setAdding(false);
        }
    }, [cartBusy]);
    const images = product.images.length > 0 ? product.images : [{ path: primaryImage }];
    const total = images.length;
    const price = money(product.price_centavos);

    const [mode, setMode] = useState<ViewMode>('photos');
    const wide = useMediaQuery(WIDE_QUERY);
    const threeDButton = useRef<HTMLButtonElement>(null);
    const showPhotos = useCallback(() => setMode('photos'), []);
    const focusToggle = useCallback(() => threeDButton.current?.focus(), []);

    const clamp = (value: number) => Math.max(1, Math.min(product.stock, value));
    const commitDraft = () => {
        const value = parseInt(draft, 10);
        const next = clamp(Number.isNaN(value) ? 1 : value);
        setQuantity(next);
        setDraft(String(next));
        return next;
    };
    const showFiber = product.fiber !== 'other';
    const hasStory =
        product.weaver !== null || showFiber || product.community !== '' || product.region !== '' || product.technique !== '' || product.story.trim() !== '';

    return (
        <StorefrontLayout meta={meta} activeNav="collection">
            <article className="v3 v3-page v3-product">
                <div className="v3-product__wrap">
                    <Breadcrumb
                        items={[
                            { href: '/', label: t('nav.home') },
                            { href: '/products', label: t('nav.collection') },
                            { href: `/products?category=${encodeURIComponent(product.category)}`, label: product.category_label },
                        ]}
                        current={product.name}
                    />

                    <div className="mt-5 grid gap-8 @min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] @min-[900px]:gap-12">
                        <div className="@min-[900px]:sticky @min-[900px]:top-24 @min-[900px]:self-start">
                            {product.has_3d && (
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <div role="group" aria-label={t('viewer.mode')} className="inline-flex rounded-control border-[1.5px] border-line-strong bg-raised p-0.5">
                                        {(['photos', '3d'] as const).map((value) => {
                                            const active = mode === value;
                                            return (
                                                <button
                                                    key={value}
                                                    ref={value === '3d' ? threeDButton : undefined}
                                                    type="button"
                                                    aria-pressed={active}
                                                    onClick={() => setMode(value)}
                                                    className={`touch-target flex h-10 items-center gap-1.5 rounded-[4px] px-3.5 text-small font-semibold transition-colors duration-[var(--duration-fast)] ${active ? 'bg-action text-on-action' : 'text-ink hover:bg-inset'}`}
                                                >
                                                    {value === 'photos' ? (
                                                        <>
                                                            <Icon name="image" size={18} />
                                                            {t('viewer.images')}
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Icon name="cube" size={18} />
                                                            3D
                                                            {!wide && <Icon name="expand" size={14} />}
                                                        </>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            <div hidden={mode === '3d'}>
                                <div className="v3-gallery">
                                    <img className="v3-gallery__backdrop" src="/assets/img/v3/card-backdrop-1.webp" alt="" aria-hidden="true" />
                                    <img
                                        src={images[image].path}
                                        alt={image === 0 ? product.name : t('product.image_alt', { name: product.name, index: image + 1, total })}
                                        width="480"
                                        height="600"
                                        className="v3-gallery__photo"
                                    />
                                </div>

                                {total > 1 && (
                                    <ul className="mt-3 flex gap-2" aria-label={t('product.choose_image')}>
                                        {images.map((item, index) => (
                                            <li key={item.path}>
                                                <button
                                                    type="button"
                                                    onClick={() => setImage(index)}
                                                    aria-label={t('product.view_n', { index: index + 1, total })}
                                                    aria-pressed={index === image}
                                                    className={`block h-[72px] w-[60px] overflow-hidden rounded-control border-2 ${index === image ? 'border-ink' : 'border-transparent opacity-80 hover:opacity-100'}`}
                                                >
                                                    <img src={item.path} alt="" width="64" height="80" loading="lazy" className="block h-full w-full object-contain" />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            {product.has_3d && (
                                <ProductViewer slug={product.slug} name={product.name} fallbackImage={primaryImage} mode={mode} onPhotos={showPhotos} returnFocus={focusToggle} />
                            )}
                        </div>

                        <div>
                            <h1 className="v3-product__title">{product.name}</h1>
                            <div className="mt-4 flex flex-wrap items-center gap-3">
                                <span className="text-h3 font-semibold tabular-nums">
                                    <span className="sr-only">{t('product.price_label')} </span>
                                    {price}
                                </span>
                                <StockChip stock={product.stock} threshold={product.low_stock_threshold} showInStock />
                            </div>
                            <p className="mt-5 text-[17px]">{product.description}</p>

                            <div className="v3-buy mt-6">
                                {product.stock === 0 ? (
                                    <>
                                        <p className="font-semibold">{t('product.sold_out_title')}</p>
                                        <Link prefetch className="btn btn--secondary mt-4" href="/products">
                                            {t('shell.browse_collection')}
                                        </Link>
                                    </>
                                ) : (
                                    <form
                                        onSubmit={(event) => {
                                            event.preventDefault();
                                            if (cartBusy) {
                                                return;
                                            }
                                            const next = commitDraft();
                                            setAdding(true);
                                            addToBag(product.id, next);
                                        }}
                                    >
                                        <div className="flex flex-wrap items-end gap-3">
                                            <div>
                                                <label className="field-label" htmlFor="product-qty">
                                                    {t('product.quantity')}
                                                </label>
                                                <div className="touch-stepper inline-flex h-11 items-stretch rounded-control border-[1.5px] border-line-strong bg-raised">
                                                    <button
                                                        type="button"
                                                        className="relative grid w-11 place-items-center rounded-l-[4px] hover:bg-inset disabled:cursor-not-allowed disabled:text-ink-2/50"
                                                        aria-label={t('product.decrease')}
                                                        disabled={quantity <= 1}
                                                        onClick={() => {
                                                            const next = clamp(quantity - 1);
                                                            setQuantity(next);
                                                            setDraft(String(next));
                                                        }}
                                                    >
                                                        <Icon name="minus" size={18} />
                                                    </button>
                                                    <input
                                                        id="product-qty"
                                                        name="quantity"
                                                        inputMode="numeric"
                                                        value={draft}
                                                        onChange={(event) => setDraft(event.target.value)}
                                                        onBlur={commitDraft}
                                                        onKeyDown={(event) => {
                                                            if (event.key === 'Enter') {
                                                                commitDraft();
                                                            }
                                                        }}
                                                        className="w-10 border-x border-line bg-transparent text-center font-semibold tabular-nums focus:outline-none focus-visible:bg-info-bg"
                                                        aria-describedby="product-qty-max"
                                                    />
                                                    <button
                                                        type="button"
                                                        className="relative grid w-11 place-items-center rounded-r-[4px] hover:bg-inset disabled:cursor-not-allowed disabled:text-ink-2/50"
                                                        aria-label={t('product.increase')}
                                                        disabled={quantity >= product.stock}
                                                        onClick={() => {
                                                            const next = clamp(quantity + 1);
                                                            setQuantity(next);
                                                            setDraft(String(next));
                                                        }}
                                                    >
                                                        <Icon name="plus" size={18} />
                                                    </button>
                                                </div>
                                            </div>
                                            <button type="submit" className="btn btn--primary btn--lg min-w-[200px] flex-1" aria-busy={adding || undefined} aria-disabled={cartBusy || undefined}>
                                                <Icon name="bag" size={20} />
                                                <span>{t('product.add_to_bag')}</span>
                                            </button>
                                        </div>
                                        <p id="product-qty-max" className="field-hint">
                                            {t('product.up_to', { count: product.stock })}
                                        </p>
                                    </form>
                                )}
                            </div>

                            <div className="mt-8 divide-y divide-line border-y border-line">
                                <section className="py-5" aria-labelledby="mat">
                                    <h2 id="mat" className="flex items-center gap-2 text-body font-semibold">
                                        <Icon name="thread" size={20} /> {t('product.materials')}
                                    </h2>
                                    <dl className="mt-3 grid grid-cols-[120px_1fr] gap-x-4 gap-y-2 text-[15px]">
                                        <dt className="text-ink-2">{t('product.material')}</dt>
                                        <dd>{product.materials}</dd>
                                        <dt className="text-ink-2">{t('product.place_of_make')}</dt>
                                        <dd>{product.place_of_make}</dd>
                                    </dl>
                                </section>

                                <section className="py-5" aria-labelledby="dim">
                                    <h2 id="dim" className="flex items-center gap-2 text-body font-semibold">
                                        <Icon name="ruler" size={20} /> {t('product.dimensions')}
                                    </h2>
                                    <div className="mt-3 flex items-center gap-6">
                                        <svg viewBox="0 0 120 100" className="h-24 w-28 flex-none text-ink-2" aria-hidden="true">
                                            <rect x="22" y="34" width="76" height="52" fill="none" stroke="currentColor" strokeWidth="1.5" />
                                            <path d="M42 34 C42 6 78 6 78 34" fill="none" stroke="currentColor" strokeWidth="1.5" />
                                            <path d="M22 94H98M10 34V86" stroke="#A8462C" strokeWidth="1.5" />
                                            <text x="60" y="100" fontSize="9" textAnchor="middle" fill="currentColor">
                                                {t('product.width_abbr')}
                                            </text>
                                            <text x="4" y="62" fontSize="9" fill="currentColor">
                                                {t('product.height_abbr')}
                                            </text>
                                        </svg>
                                        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-[15px] tabular-nums">
                                            <dt className="text-ink-2">{t('product.width')}</dt>
                                            <dd>{t('product.cm', { value: product.dimensions.width })}</dd>
                                            <dt className="text-ink-2">{t('product.height')}</dt>
                                            <dd>{t('product.cm', { value: product.dimensions.height })}</dd>
                                            <dt className="text-ink-2">{t('product.depth')}</dt>
                                            <dd>{t('product.cm', { value: product.dimensions.depth })}</dd>
                                        </dl>
                                    </div>
                                </section>

                                <section className="py-5" aria-labelledby="ship">
                                    <h2 id="ship" className="flex items-center gap-2 text-body font-semibold">
                                        <Icon name="truck" size={20} /> {t('product.shipping')}
                                    </h2>
                                    <ul className="mt-3 grid grid-cols-2 gap-2 text-small">
                                        {shippingRates.map((rate) => (
                                            <li key={rate.region} className="rounded-control border border-line px-3 py-2">
                                                <span className="block font-semibold">{rate.label}</span>
                                                <span className="block text-ink-2 tabular-nums">{money(rate.fee_centavos)}</span>
                                                <span className="block text-caption text-ink-2">{t(`shipping.days.${rate.region}`)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                    <p className="mt-2 text-small text-ink-2">{t('product.free_above', { amount: money(freeShippingAbove) })}</p>
                                </section>
                            </div>
                        </div>
                    </div>
                </div>

                {hasStory && (
                    <section className="v3-museum" aria-labelledby="story">
                        <div className="v3-museum__card-wrap">
                            <img className="v3-museum__texture" src="/assets/img/v3/texture-orange-2.webp" alt="" aria-hidden="true" loading="lazy" />
                            <div className="v3-museum__card">
                                {product.weaver && (
                                    <div className="v3-museum__maker">
                                        <img className={`v3-museum__portrait${product.weaver.photo_path ? ' is-custom' : ''}`} src={weaverPhoto(product.weaver)} alt="" width="112" height="112" loading="lazy" />
                                        <div>
                                            <p className="v3-museum__label">{t('product.woven_by')}</p>
                                            <p className="v3-museum__name">{product.weaver.display_name}</p>
                                        </div>
                                    </div>
                                )}
                                <dl className="v3-museum__facts">
                                    {(product.community !== '' || product.region !== '') && (
                                        <div>
                                            <dt>{t('heritage.community')}</dt>
                                            <dd>{[product.community, product.region].filter((v) => v !== '').join(', ')}</dd>
                                        </div>
                                    )}
                                    {showFiber && (
                                        <div>
                                            <dt>{t('product.fiber')}</dt>
                                            <dd>{t(`fiber.${product.fiber}`)}</dd>
                                        </div>
                                    )}
                                    {product.technique !== '' && (
                                        <div>
                                            <dt>{t('product.technique')}</dt>
                                            <dd>{product.technique}</dd>
                                        </div>
                                    )}
                                </dl>
                            </div>
                        </div>
                        <div className="v3-museum__story">
                            <h2 id="story" className="v3-museum__title v3-gradient-text--diagonal">
                                {t('product.story_heading', { name: product.name })}
                            </h2>
                            {product.story.trim() !== '' && <Paragraphs text={product.story} className="v3-museum__para" />}
                            {product.weaver && (
                                <Link prefetch className="v3-museum__link" href={`/weavers/${encodeURIComponent(product.weaver.slug)}`}>
                                    {t('product.view_weaver')}
                                </Link>
                            )}
                        </div>
                    </section>
                )}
            </article>

        </StorefrontLayout>
    );
}
