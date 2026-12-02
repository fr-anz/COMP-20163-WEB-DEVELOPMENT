import { Link, usePage } from '@inertiajs/react';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { CartEmpty, CartNotices } from '@/components/cart/CartBits';
import CartLineItem from '@/components/cart/CartLineItem';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { FREE_ABOVE, LOWEST_RATE, RATES } from '@/lib/cart';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Meta, SharedProps } from '@/types';

const REGIONS = ['metro_manila', 'luzon', 'visayas', 'mindanao'];

/**
 * Cart page (R7–R12), v3 skin: lines with steppers, stock notices, and a summary with
 * a live shipping estimate by region (free strictly above ₱5,000).
 */
export default function Cart({ meta, message, region: initialRegion }: { meta: Meta; message: string | null; region: string }) {
    const { t, tn } = useT();
    const cart = usePage<SharedProps>().props.cart!;
    const [region, setRegion] = useState(initialRegion);

    const free = cart.subtotal_centavos > FREE_ABOVE;
    const selected = RATES[region];
    const shipping = free ? 0 : (selected ?? LOWEST_RATE);
    const shippingLabel = free ? t('cart.free') : selected ? money(selected) : t('cart.from', { amount: money(LOWEST_RATE) });

    return (
        <StorefrontLayout meta={meta}>
            <div className="v3 v3-cart mx-auto max-w-[1180px] px-4 py-8 @3xl:px-8 @3xl:py-12">
                <h1 tabIndex={-1} className="v3-title v3-gradient-text--diagonal focus:outline-none">
                    {t('shell.your_bag')}
                </h1>

                {message && (
                    <p className="mt-4 flex items-start gap-2 rounded-control bg-info-bg px-3 py-2 text-small font-medium text-info" role="status">
                        <Icon name="info" size={16} className="mt-0.5 flex-none" />
                        <span>{message}</span>
                    </p>
                )}

                <div className="mt-6" data-cart-page-content>
                    {cart.lines.length > 0 ? (
                        <div className="grid gap-8 @4xl:grid-cols-[minmax(0,1fr)_360px]">
                            <div>
                                <CartNotices notices={cart.notices} className="mb-4" />
                                <ul className="divide-y divide-line border-y border-line" data-cart-lines>
                                    {cart.lines.map((line) => (
                                        <CartLineItem key={line.product_id} line={line} mode="page" />
                                    ))}
                                </ul>
                                <p className="mt-6 text-small">
                                    <Link className="btn btn--tertiary" href="/products">
                                        <Icon name="arrow-left" size={20} />
                                        <span>{t('cart.keep_browsing')}</span>
                                    </Link>
                                </p>
                            </div>
                            <aside className="self-start rounded-panel border border-line bg-surface p-5" data-cart-summary aria-labelledby="cart-summary-title">
                                <h2 id="cart-summary-title" className="text-h3 font-semibold">
                                    {t('cart.summary')}
                                </h2>
                                <div className="mt-4">
                                    <label className="field-label" htmlFor="cart-region">
                                        {t('cart.estimate_to')}
                                    </label>
                                    <select id="cart-region" name="region" className="input" aria-describedby="cart-region-hint" value={region} onChange={(event) => setRegion(event.target.value)}>
                                        <option value="">{t('cart.choose_region_group')}</option>
                                        {REGIONS.map((key) => (
                                            <option key={key} value={key}>
                                                {t(`region.${key}`)} — {money(RATES[key])} · {t(`shipping.days.${key}`)}
                                            </option>
                                        ))}
                                    </select>
                                    <p id="cart-region-hint" className="field-hint">
                                        {t('cart.region_hint', { amount: money(FREE_ABOVE) })}
                                    </p>
                                </div>
                                <div className="mt-5">
                                    <dl className="space-y-2 text-[15px]">
                                        <div className="flex justify-between">
                                            <dt className="text-ink-2">{t('cart.subtotal', { items: tn('shell.items', cart.count) })}</dt>
                                            <dd className="font-medium tabular-nums">{money(cart.subtotal_centavos)}</dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-ink-2">{t('cart.shipping_estimate')}</dt>
                                            <dd className="font-medium tabular-nums">{shippingLabel}</dd>
                                        </div>
                                        <div className="flex justify-between border-t border-line pt-3 text-body">
                                            <dt className="font-semibold">{t('cart.estimated_total')}</dt>
                                            <dd className="text-h3 font-semibold tabular-nums">{money(cart.subtotal_centavos + shipping)}</dd>
                                        </div>
                                    </dl>
                                </div>
                                <div className="mt-5">
                                    <Link href="/checkout" className="btn btn--primary btn--lg w-full">
                                        <span>{t('cart.checkout')}</span>
                                        <Icon name="arrow-right" size={20} />
                                    </Link>
                                </div>
                            </aside>
                        </div>
                    ) : (
                        <>
                            <CartNotices notices={cart.notices} className="mb-4" />
                            <CartEmpty />
                        </>
                    )}
                </div>
            </div>
        </StorefrontLayout>
    );
}
