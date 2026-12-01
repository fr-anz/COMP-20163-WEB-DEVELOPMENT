import { Link } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import Breadcrumb from '@/components/Breadcrumb';
import { Paragraphs } from '@/components/Content';
import Icon from '@/components/Icon';
import StockChip from '@/components/StockChip';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { addToBag } from '@/lib/cart';
import { money } from '@/lib/format';
import { useT, type Params } from '@/lib/i18n';
import { mountProductViewer } from '@/lib/productViewer';
import type { Meta, ProductDetail } from '@/types';

type Props = {
    meta: Meta;
    product: ProductDetail;
    primaryImage: string;
    shippingRates: { region: string; label: string; fee_centavos: number }[];
    freeShippingAbove: number;
};

/**
 * Product detail (R3–R7, R29): gallery, the 3D viewer with Peek inside,
 * price and stock, add to bag with a quantity stepper, the artifact label
 * (weaver, community, region, fiber, technique, story), dimensions and
 * shipping rates.
 */
export default function Product({ meta, product, primaryImage, shippingRates, freeShippingAbove }: Props) {
    const { t } = useT();
    const page = useRef<HTMLElement>(null);
    const [image, setImage] = useState(0);
    const [quantity, setQuantity] = useState(1);
    const images = product.images.length > 0 ? product.images : [{ path: primaryImage }];
    const total = images.length;
    const price = money(product.price_centavos);

    useEffect(() => {
        if (!page.current || !product.has_3d) {
            return;
        }
        return mountProductViewer(page.current, {
            slug: product.slug,
            fallbackImage: primaryImage,
            productName: product.name,
            i18n: (key: string, params?: Params) => t(`js.${key}`, params),
        });
        // The viewer is mounted once per product; t() changes only with the language.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [product.slug]);

    const clamp = (value: number) => Math.max(1, Math.min(product.stock, value));
    const showFiber = product.fiber !== 'other';
    const hasStory =
        product.weaver !== null || showFiber || product.community !== '' || product.region !== '' || product.technique !== '' || product.story.trim() !== '';

    return (
        <StorefrontLayout meta={meta} activeNav="collection">
            <article ref={page} data-product-page data-product-slug={product.slug} data-fallback-image={primaryImage}>
                <div className="mx-auto max-w-[1280px] px-4 py-6 @3xl:px-8 @3xl:py-10">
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
                                    <div role="group" aria-label={t('viewer.mode')} data-view-toggle hidden className="inline-flex rounded-control border-[1.5px] border-line-strong bg-raised p-0.5">
                                        <button
                                            type="button"
                                            aria-pressed="true"
                                            data-mode="photos"
                                            className="touch-target flex h-10 items-center gap-1.5 rounded-[4px] px-3.5 text-small font-semibold transition-colors duration-[var(--duration-fast)] bg-ink text-inverse"
                                        >
                                            <Icon name="image" size={18} />
                                            {t('viewer.images')}
                                        </button>
                                        <button
                                            type="button"
                                            aria-pressed="false"
                                            data-mode="3d"
                                            className="touch-target flex h-10 items-center gap-1.5 rounded-[4px] px-3.5 text-small font-semibold transition-colors duration-[var(--duration-fast)] text-ink hover:bg-inset"
                                        >
                                            <Icon name="cube" size={18} />
                                            3D
                                            <span data-viewer-expand hidden>
                                                <Icon name="expand" size={14} />
                                            </span>
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div data-photos-panel>
                                <div className="aspect-[4/5] overflow-hidden rounded-panel border border-line bg-[#F3EEE4] @min-[900px]:aspect-[5/5]">
                                    <img
                                        src={images[image].path}
                                        alt={image === 0 ? product.name : t('product.image_alt', { name: product.name, index: image + 1, total })}
                                        width="480"
                                        height="600"
                                        className="block h-full w-full object-contain"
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
                                <div data-viewer-inline-slot>
                                    <div className="viewer relative" data-viewer hidden>
                                        <div
                                            className="relative aspect-[4/5] select-none overflow-hidden rounded-panel border border-line @min-[900px]:aspect-[5/5]"
                                            style={{ background: 'radial-gradient(120% 80% at 50% 30%, #FFFCF6 0%, #F3ECDF 60%, #E8DECC 100%)' }}
                                        >
                                            <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5">
                                                <span className="chip bg-info-bg text-info" data-viewer-interior-chip hidden>
                                                    {t('viewer.interior')}
                                                </span>
                                            </div>
                                            <p className="viewer__status sr-only" data-viewer-status role="status" aria-live="polite" />

                                            <div className="absolute inset-0 grid place-items-center" data-viewer-loading>
                                                <div role="status" className="flex flex-col items-center gap-3">
                                                    <div className="flex h-8 w-16 flex-col justify-between" aria-hidden="true">
                                                        <span className="block h-1.5 origin-left rounded-sm bg-action" style={{ animation: 'habi-weave-load 1.2s 0s var(--ease-weave) infinite' }} />
                                                        <span className="block h-1.5 origin-left rounded-sm bg-yellow-400" style={{ animation: 'habi-weave-load 1.2s 0.15s var(--ease-weave) infinite' }} />
                                                        <span className="block h-1.5 origin-left rounded-sm bg-green-700" style={{ animation: 'habi-weave-load 1.2s 0.3s var(--ease-weave) infinite' }} />
                                                    </div>
                                                    <span className="text-small text-ink-2">{t('viewer.preparing')}</span>
                                                </div>
                                            </div>

                                            <div className="absolute inset-0 grid place-items-center p-6 text-center" data-viewer-error role="alert" hidden>
                                                <div className="max-w-xs">
                                                    <span className="mx-auto block text-error">
                                                        <Icon name="alert" />
                                                    </span>
                                                    <p className="mt-2 font-semibold">{t('viewer.error_title')}</p>
                                                    <p className="mt-1 text-small text-ink-2">{t('viewer.error_body')}</p>
                                                    <button type="button" className="btn btn--secondary mt-4" data-viewer-retry>
                                                        <Icon name="rotate" />
                                                        {t('viewer.retry')}
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="absolute inset-0 grid place-items-center p-6 text-center" data-viewer-nowebgl hidden>
                                                <div className="max-w-xs rounded-panel border border-line bg-surface p-6 shadow-popover">
                                                    <span className="mx-auto block text-ink-2">
                                                        <Icon name="image" />
                                                    </span>
                                                    <p className="mt-2 font-semibold">{t('viewer.nowebgl_title')}</p>
                                                    <p className="mt-1 text-small text-ink-2">{t('viewer.nowebgl_body')}</p>
                                                    <button type="button" className="btn btn--secondary mt-4" data-viewer-images>
                                                        <Icon name="image" />
                                                        {t('viewer.images_instead')}
                                                    </button>
                                                </div>
                                            </div>

                                            <div
                                                className="viewer__stage absolute inset-0 cursor-grab touch-none active:cursor-grabbing focus-visible:outline-offset-[-4px]"
                                                tabIndex={0}
                                                role="img"
                                                aria-roledescription={t('viewer.roledescription')}
                                                aria-label={t('js.viewer.stage_exterior', { name: product.name })}
                                                data-viewer-stage
                                            >
                                                <div className="viewer__holder h-full w-full" data-viewer-container />
                                            </div>

                                            <div className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2">
                                                <div className="viewer__controls flex items-center gap-1 rounded-control border border-line bg-surface/95 p-1 shadow-popover" data-viewer-controls hidden>
                                                    <button type="button" className="icon-btn relative" data-viewer-rotate data-h="-0.785398" data-v="0" aria-label={t('viewer.rotate_left')} title={t('viewer.rotate_left')}>
                                                        <Icon name="arrow-left" />
                                                    </button>
                                                    <button type="button" className="icon-btn relative" data-viewer-rotate data-h="0.785398" data-v="0" aria-label={t('viewer.rotate_right')} title={t('viewer.rotate_right')}>
                                                        <Icon name="arrow-right" />
                                                    </button>
                                                    <button type="button" className="icon-btn relative" data-viewer-pause aria-pressed="true" aria-label={t('js.viewer.pause')} title={t('js.viewer.pause')}>
                                                        <span data-viewer-icon-pause>
                                                            <Icon name="pause" />
                                                        </span>
                                                        <span data-viewer-icon-play hidden>
                                                            <Icon name="play" />
                                                        </span>
                                                    </button>
                                                    <button type="button" className="icon-btn relative" data-viewer-reset aria-label={t('viewer.reset')} title={t('viewer.reset')}>
                                                        <Icon name="reset" />
                                                    </button>
                                                </div>
                                                <button type="button" className="btn btn--secondary btn--sm shadow-popover" data-viewer-peek aria-pressed="false" hidden>
                                                    <span data-viewer-icon-peek>
                                                        <Icon name="eye" size={18} />
                                                    </span>
                                                    <span data-viewer-icon-outside hidden>
                                                        <Icon name="arrow-up" size={18} />
                                                    </span>
                                                    <span data-viewer-peek-label>{t('js.viewer.peek')}</span>
                                                </button>
                                            </div>
                                        </div>
                                        <p className="viewer__note mt-2 text-caption text-ink-2" data-viewer-note hidden />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div>
                            <h1 className="mt-1 font-display text-[30px] font-bold @3xl:text-h1">{product.name}</h1>
                            <div className="mt-4 flex flex-wrap items-center gap-3">
                                <span className="text-h3 font-semibold tabular-nums">
                                    <span className="sr-only">{t('product.price_label')} </span>
                                    {price}
                                </span>
                                <StockChip stock={product.stock} threshold={product.low_stock_threshold} showInStock />
                            </div>
                            <p className="mt-5 text-[17px]">{product.description}</p>

                            <div className="mt-6 rounded-panel border border-line bg-surface p-5">
                                {product.stock === 0 ? (
                                    <>
                                        <p className="font-semibold">{t('product.sold_out_title')}</p>
                                        <Link className="btn btn--secondary mt-4" href="/products">
                                            {t('shell.browse_collection')}
                                        </Link>
                                    </>
                                ) : (
                                    <form
                                        className="flex flex-wrap items-end gap-3"
                                        onSubmit={(event) => {
                                            event.preventDefault();
                                            addToBag(product.id, clamp(quantity));
                                        }}
                                    >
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
                                                    onClick={() => setQuantity(clamp(quantity - 1))}
                                                >
                                                    <Icon name="minus" size={18} />
                                                </button>
                                                <input
                                                    id="product-qty"
                                                    name="quantity"
                                                    inputMode="numeric"
                                                    value={quantity}
                                                    min={1}
                                                    max={product.stock}
                                                    onChange={(event) => {
                                                        const value = parseInt(event.target.value, 10);
                                                        setQuantity(Number.isNaN(value) ? 1 : clamp(value));
                                                    }}
                                                    className="w-10 border-x border-line bg-transparent text-center font-semibold tabular-nums focus:outline-none focus-visible:bg-info-bg"
                                                    aria-describedby="product-qty-max"
                                                />
                                                <button
                                                    type="button"
                                                    className="relative grid w-11 place-items-center rounded-r-[4px] hover:bg-inset disabled:cursor-not-allowed disabled:text-ink-2/50"
                                                    aria-label={t('product.increase')}
                                                    disabled={quantity >= product.stock}
                                                    onClick={() => setQuantity(clamp(quantity + 1))}
                                                >
                                                    <Icon name="plus" size={18} />
                                                </button>
                                            </div>
                                            <p id="product-qty-max" className="field-hint">
                                                {t('product.up_to', { count: product.stock })}
                                            </p>
                                        </div>
                                        <button type="submit" className="btn btn--primary btn--lg min-w-[200px] flex-1">
                                            <Icon name="bag" size={20} />
                                            <span>{t('product.add_to_bag_price', { price })}</span>
                                        </button>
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

                                {hasStory && (
                                    <section className="py-5" aria-labelledby="story">
                                        <h2 id="story" className="flex items-center gap-2 text-body font-semibold">
                                            <Icon name="thread" size={20} /> {product.weaver ? product.weaver.display_name : t('product.story')}
                                        </h2>
                                        <dl className="mt-3 grid grid-cols-[120px_1fr] gap-x-4 gap-y-2 text-[15px]">
                                            {product.weaver && (
                                                <>
                                                    <dt className="text-ink-2">{t('product.weaver')}</dt>
                                                    <dd>
                                                        <Link className="link touch-link" href={`/weavers/${encodeURIComponent(product.weaver.slug)}`}>
                                                            {product.weaver.display_name}
                                                        </Link>
                                                    </dd>
                                                </>
                                            )}
                                            {product.community !== '' && (
                                                <>
                                                    <dt className="text-ink-2">{t('heritage.community')}</dt>
                                                    <dd>{product.community}</dd>
                                                </>
                                            )}
                                            {product.region !== '' && (
                                                <>
                                                    <dt className="text-ink-2">{t('heritage.region')}</dt>
                                                    <dd>{product.region}</dd>
                                                </>
                                            )}
                                            {showFiber && (
                                                <>
                                                    <dt className="text-ink-2">{t('product.fiber')}</dt>
                                                    <dd>{t(`fiber.${product.fiber}`)}</dd>
                                                </>
                                            )}
                                            {product.technique !== '' && (
                                                <>
                                                    <dt className="text-ink-2">{t('product.technique')}</dt>
                                                    <dd>{product.technique}</dd>
                                                </>
                                            )}
                                        </dl>
                                        {product.story.trim() !== '' && (
                                            <div className="mt-4 max-w-[68ch] text-[15px]">
                                                <Paragraphs text={product.story} className="mt-3" />
                                            </div>
                                        )}
                                    </section>
                                )}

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
                                                <span className="text-ink-2">
                                                    {money(rate.fee_centavos)} · {t(`shipping.days.${rate.region}`)}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                    <p className="mt-2 text-small text-ink-2">{t('product.free_above', { amount: money(freeShippingAbove) })}</p>
                                </section>
                            </div>
                        </div>
                    </div>
                </div>
            </article>

            {product.has_3d && (
                <dialog
                    className="anim-fade-up relative m-auto flex h-full max-h-full w-full max-w-none flex-col overflow-hidden rounded-none bg-surface p-0 shadow-overlay"
                    data-viewer-dialog
                    aria-labelledby="viewer-dialog-title"
                >
                    <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
                        <div>
                            <h2 className="text-h3 font-semibold" id="viewer-dialog-title">
                                {t('viewer.dialog_title', { name: product.name })}
                            </h2>
                        </div>
                        <button type="button" className="icon-btn relative -mt-1.5 -mr-2" data-viewer-close aria-label={t('viewer.close_dialog')} autoFocus>
                            <Icon name="close" />
                        </button>
                    </div>
                    <div className="flex-1 overflow-auto p-0" data-viewer-dialog-slot />
                </dialog>
            )}
        </StorefrontLayout>
    );
}
