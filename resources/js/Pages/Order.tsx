import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { CopyButton, useCheckoutFocus } from '@/components/checkout/CheckoutParts';
import { PaymentChip, useOrderLabels } from '@/components/OrderLabels';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { money } from '@/lib/format';
import { useT, withElements } from '@/lib/i18n';
import type { Meta, Order as OrderRow } from '@/types';

/** Step 4: order confirmation with the reference to track it (R16). */
export default function Order({ meta, order, regions, deliveryEstimate }: { meta: Meta; order: OrderRow; regions: Record<string, string>; deliveryEstimate: string }) {
    const { t } = useT();
    const labels = useOrderLabels();
    useCheckoutFocus();

    const shipLines = [
        order.customer_name,
        order.shipping_address1 + (order.shipping_address2 ? `, ${order.shipping_address2}` : ''),
        `${order.shipping_city} ${order.shipping_postal_code}`,
        regions[order.shipping_region] ?? order.shipping_region,
    ];
    const items = order.items.map((item) => `${item.qty} × ${item.name_snapshot}`).join(', ');

    return (
        <StorefrontLayout meta={meta}>
            <div className="v3 v3-checkout mx-auto max-w-[1180px] px-4 py-6 @3xl:px-8 @3xl:py-10">
                <p className="v3-checkout__title v3-gradient-text--diagonal" aria-hidden="true">
                    {t('checkout.title')}
                </p>
                <div className="v3-confirm">
                    <div>
                        <div aria-label={t('checkout.progress')}>
                            <p className="text-small font-semibold">
                                {t('checkout.step_of', { step: 4, total: 4 })} · <span className="font-normal text-ink-2">{t('checkout.step.confirmation')}</span>
                            </p>
                            <div className="mt-2 grid grid-cols-4 gap-1" aria-hidden="true">
                                {[1, 2, 3, 4].map((i) => (
                                    <span key={i} className="h-1.5 rounded-sm bg-action" />
                                ))}
                            </div>
                        </div>

                        <div className="v3-confirm__check">
                            <Icon name="check" size={28} />
                        </div>
                        <h1 tabIndex={-1} className="v3-confirm__title focus:outline-none">
                            {t('order.thanks')}
                        </h1>
                        <div className="v3-confirm__ref">
                            <label htmlFor="o-ref" className="v3-confirm__ref-label">
                                {t('order.reference')}
                            </label>
                            <div className="v3-confirm__ref-row">
                                <input id="o-ref" className="v3-confirm__ref-value" readOnly value={order.order_number} aria-describedby="o-ref-hint" />
                                <CopyButton text={order.order_number} label={t('order.copy_reference')} className="v3-confirm__copy" />
                            </div>
                        </div>
                        <div className="mt-3 text-center">
                            <p id="o-ref-hint" className="field-hint">
                                {withElements(t('order.reference_hint'), {
                                    link: (
                                        <Link href="/track" className="link">
                                            {t('order.reference_hint_link')}
                                        </Link>
                                    ),
                                })}
                            </p>
                        </div>

                        <dl className="v3-confirm__facts">
                            <div>
                                <dt className="text-caption text-ink-2">{t('order.items')}</dt>
                                <dd>{items}</dd>
                            </div>
                            <div>
                                <dt className="text-caption text-ink-2">{t('order.shipping_to')}</dt>
                                <dd className="whitespace-pre-line">{shipLines.join('\n')}</dd>
                            </div>
                            <div>
                                <dt className="text-caption text-ink-2">{t('checkout.total')}</dt>
                                <dd className="font-semibold tabular-nums">{money(order.total_centavos)}</dd>
                            </div>
                            <div>
                                <dt className="text-caption text-ink-2">{t('order.status')}</dt>
                                <dd>{order.status === 'pending' ? t('order.awaiting_confirmation') : labels.status(order.status)}</dd>
                            </div>
                            <div>
                                <dt className="text-caption text-ink-2">{t('checkout.step.payment')}</dt>
                                <dd>
                                    {order.payment_method === 'card'
                                        ? t('payment.card_ending', { brand: order.payment_brand || t('method.card'), last4: order.payment_last4 ?? '' })
                                        : labels.method(order.payment_method)}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-caption text-ink-2">{t('order.payment_status')}</dt>
                                <dd className="mt-0.5">
                                    <PaymentChip status={order.payment_status} />
                                </dd>
                            </div>
                            <div className="@3xl:col-span-2">
                                <dt className="text-caption text-ink-2">{t('review.delivery')}</dt>
                                <dd>{deliveryEstimate}</dd>
                            </div>
                        </dl>

                        {order.payment_method === 'transfer' && order.payment_status === 'for_verification' && (
                            <p className="mt-4 flex items-start gap-2 text-small text-ink-2">
                                <Icon name="info" size={18} className="mt-0.5 flex-none" />
                                {t('order.transfer_note')}
                            </p>
                        )}
                        {order.payment_method === 'cod' && order.payment_status === 'unpaid' && (
                            <p className="mt-4 flex items-start gap-2 text-small text-ink-2">
                                <Icon name="info" size={18} className="mt-0.5 flex-none" />
                                {t('order.cod_note', { amount: money(order.total_centavos) })}
                            </p>
                        )}

                        <div className="v3-confirm__actions">
                            <Link href="/track" className="v3-solid-btn">
                                {t('order.track_status')}
                            </Link>
                            <Link href="/products" className="v3-outline-btn">
                                {t('order.continue')}
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </StorefrontLayout>
    );
}
