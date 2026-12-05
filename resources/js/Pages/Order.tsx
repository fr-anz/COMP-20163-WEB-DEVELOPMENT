import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { CheckoutShell, CopyButton, useCheckoutFocus } from '@/components/checkout/CheckoutParts';
import { PaymentChip, useOrderLabels } from '@/components/OrderLabels';
import { money } from '@/lib/format';
import { useT, withElements } from '@/lib/i18n';
import type { Meta, Order as OrderRow } from '@/types';

/**
 * Order confirmation (R16), in the same checkout shell as the steps before it: the thank-you and
 * reference to track the order on the left, what was ordered on the summary panel.
 */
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
    const paymentText =
        order.payment_method === 'card'
            ? t('payment.card_ending', { brand: order.payment_brand || t('method.card'), last4: order.payment_last4 ?? '' })
            : labels.method(order.payment_method);

    const aside = (
        <div className="hx-summary">
            <ul className="hx-summary__lines">
                {order.items.map((item, index) => (
                    <li key={index} className="hx-line hx-line--text">
                        <span className="hx-line__text">
                            <span className="hx-line__name">{item.name_snapshot}</span>
                        </span>
                        <span className="hx-line__meta">{t('checkout.qty', { count: item.qty })}</span>
                    </li>
                ))}
            </ul>
            <dl className="hx-totals">
                <div className="hx-totals__grand">
                    <dt>{t('checkout.total')}</dt>
                    <dd>
                        <span className="hx-totals__currency">{t('checkout.currency')}</span>
                        {money(order.total_centavos)}
                    </dd>
                </div>
            </dl>
        </div>
    );

    return (
        <CheckoutShell meta={meta} aside={aside}>
            <div className="hx-thanks">
                <span className="hx-thanks__check" aria-hidden="true">
                    <Icon name="check" size={28} />
                </span>
                <div>
                    <p className="hx-thanks__step">{t('checkout.step.confirmation')}</p>
                    <h1 tabIndex={-1} className="hx-title hx-thanks__title">
                        {t('order.thanks')}
                    </h1>
                </div>
            </div>

            <div className="hx-ref">
                <div className="min-w-0">
                    <label htmlFor="o-ref" className="hx-ref__label">
                        {t('order.reference')}
                    </label>
                    <input id="o-ref" className="hx-ref__value" readOnly value={order.order_number} aria-describedby="o-ref-hint" />
                </div>
                <CopyButton text={order.order_number} label={t('order.copy_reference')} className="hx-ref__copy" />
            </div>
            <p id="o-ref-hint" className="field-hint">
                {withElements(t('order.reference_hint'), {
                    link: (
                        <Link href="/track" className="link">
                            {t('order.reference_hint_link')}
                        </Link>
                    ),
                })}
            </p>

            {order.payment_method === 'transfer' && order.payment_status === 'for_verification' && (
                <p className="hx-note">
                    <Icon name="info" size={18} className="mt-0.5 flex-none" />
                    {t('order.transfer_note')}
                </p>
            )}
            {order.payment_method === 'cod' && order.payment_status === 'unpaid' && (
                <p className="hx-note">
                    <Icon name="info" size={18} className="mt-0.5 flex-none" />
                    {t('order.cod_note', { amount: money(order.total_centavos) })}
                </p>
            )}

            <dl className="hx-recap">
                <div className="hx-recap__row">
                    <dt>{t('order.status')}</dt>
                    <dd>{order.status === 'pending' ? t('order.awaiting_confirmation') : labels.status(order.status)}</dd>
                </div>
                <div className="hx-recap__row">
                    <dt>{t('order.shipping_to')}</dt>
                    <dd>
                        {shipLines.map((line) => (
                            <span key={line} className="block">
                                {line}
                            </span>
                        ))}
                    </dd>
                </div>
                <div className="hx-recap__row">
                    <dt>{t('review.delivery')}</dt>
                    <dd>{deliveryEstimate}</dd>
                </div>
                <div className="hx-recap__row">
                    <dt>{t('checkout.step.payment')}</dt>
                    <dd>
                        <span className="block">{paymentText}</span>
                        <span className="mt-1.5 block">
                            <span className="sr-only">{t('order.payment_status')} </span>
                            <PaymentChip status={order.payment_status} />
                        </span>
                    </dd>
                </div>
            </dl>

            <div className="hx-actions">
                <Link href="/track" className="btn btn--primary btn--lg hx-primary">
                    <span>{t('order.track_status')}</span>
                    <Icon name="arrow-right" size={20} />
                </Link>
                <Link href="/products" className="hx-back">
                    <Icon name="chevron-left" size={18} />
                    <span>{t('order.continue')}</span>
                </Link>
            </div>
        </CheckoutShell>
    );
}
