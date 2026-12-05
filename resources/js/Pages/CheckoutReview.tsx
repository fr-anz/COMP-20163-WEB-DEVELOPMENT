import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { CheckoutActions, CheckoutShell, CheckoutTitle, ErrorBanner, Spinner, useCheckoutFocus } from '@/components/checkout/CheckoutParts';
import { useT } from '@/lib/i18n';
import type { Cart, Meta } from '@/types';

type Props = {
    meta: Meta;
    checkoutCart: Cart;
    shipping: Record<string, string>;
    regions: Record<string, string>;
    shippingFeeCentavos: number;
    totalCentavos: number;
    payment: { method: string | null; sender_reference: string | null; brand: string | null; last4: string | null };
    idempotencyKey: string;
    deliveryEstimate: string;
    message: string | null;
};

/** Checkout step 3: review and Place order (idempotent per key, R16). */
export default function CheckoutReview({ meta, checkoutCart, shipping, regions, shippingFeeCentavos, totalCentavos, payment, idempotencyKey, deliveryEstimate, message }: Props) {
    const { t } = useT();
    const [placing, setPlacing] = useState(false);
    useCheckoutFocus([message]);

    const regionLabel = regions[shipping.region ?? ''] ?? shipping.region ?? '';
    const summary = { cart: checkoutCart, step: 3, regionLabel, shippingFeeCentavos, totalCentavos };
    const contactLines = [shipping.email ?? '', shipping.phone ?? ''].filter((line) => line !== '');
    const shipLines = [
        shipping.name ?? '',
        (shipping.address1 ?? '') + (shipping.address2 ? `, ${shipping.address2}` : ''),
        `${shipping.city ?? ''} ${shipping.postal_code ?? ''}`.trim(),
        regionLabel,
    ].filter((line) => line !== '');
    const paymentText =
        payment.method === 'cod'
            ? t('method.cod')
            : payment.method === 'transfer'
              ? t('review.transfer_reference', { reference: payment.sender_reference ?? '' })
              : t('payment.card_ending', { brand: payment.brand || t('method.card'), last4: payment.last4 ?? '' });

    const place = () => {
        router.post('/checkout/place', { idempotency_key: idempotencyKey }, { onStart: () => setPlacing(true), onFinish: () => setPlacing(false) });
    };

    const row = (title: string, lines: string[], href: string, editLabel: string) => (
        <div className="hx-recap__row">
            <dt>{title}</dt>
            <dd>
                {lines.map((line) => (
                    <span key={line} className="block">
                        {line}
                    </span>
                ))}
            </dd>
            <dd className="hx-recap__edit">
                <Link href={href} aria-label={editLabel} className="hx-change">
                    {t('review.edit')}
                </Link>
            </dd>
        </div>
    );

    return (
        <CheckoutShell meta={meta} step={3} summary={summary}>
            <CheckoutTitle>{t('review.heading')}</CheckoutTitle>

            {message && (
                <ErrorBanner className="mb-6">
                    <p className="text-[15px] font-semibold">{message}</p>
                </ErrorBanner>
            )}

            <dl className="hx-recap">
                {row(t('checkout.section.contact'), contactLines, '/checkout', t('review.edit_contact'))}
                {row(t('review.ship_to'), shipLines, '/checkout', t('review.edit_ship_to'))}
                {row(t('review.delivery'), [deliveryEstimate], '/checkout', t('review.edit_delivery'))}
                {row(t('checkout.step.payment'), [paymentText], '/checkout/payment', t('review.edit_payment'))}
            </dl>

            <form
                method="post"
                action="/checkout/place"
                onSubmit={(event) => {
                    event.preventDefault();
                    place();
                }}
            >
                <CheckoutActions back={{ href: '/checkout/payment', label: t('checkout.back_to_payment') }}>
                    <button type="submit" className="btn btn--primary btn--lg hx-primary" disabled={placing} aria-busy={placing || undefined}>
                        <span className="inline-flex items-center gap-2">
                            {placing ? (
                                <>
                                    <Spinner />
                                    <span>{t('checkout.placing')}</span>
                                </>
                            ) : (
                                <>
                                    <Icon name="lock" size={20} />
                                    <span>{t('review.place_order')}</span>
                                </>
                            )}
                        </span>
                    </button>
                </CheckoutActions>
                {placing && (
                    <p className="mt-4 text-small text-ink-2" role="status">
                        {t('review.placing')}
                    </p>
                )}
            </form>
        </CheckoutShell>
    );
}
