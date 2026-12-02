import { router } from '@inertiajs/react';
import { useState } from 'react';
import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { CheckoutStepper, CheckoutTopBar, ErrorBanner, Spinner, SummaryAside, SummaryDisclosure, useCheckoutFocus } from '@/components/checkout/CheckoutParts';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { money } from '@/lib/format';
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
    const shipLines = [
        shipping.name ?? '',
        (shipping.address1 ?? '') + (shipping.address2 ? `, ${shipping.address2}` : ''),
        `${shipping.city ?? ''} ${shipping.postal_code ?? ''}`,
        regionLabel,
        `${shipping.phone ?? ''} · ${shipping.email ?? ''}`,
    ];
    const paymentText =
        payment.method === 'cod'
            ? t('method.cod')
            : payment.method === 'transfer'
              ? t('review.transfer_reference', { reference: payment.sender_reference ?? '' })
              : t('payment.card_ending', { brand: payment.brand || t('method.card'), last4: payment.last4 ?? '' });

    const place = () => {
        router.post('/checkout/place', { idempotency_key: idempotencyKey }, { onStart: () => setPlacing(true), onFinish: () => setPlacing(false) });
    };

    const row = (title: string, text: string, href: string, editLabel: string) => (
        <div className="flex items-start justify-between gap-4 p-4">
            <div>
                <p className="text-small font-semibold">{title}</p>
                <p className="mt-1 text-small whitespace-pre-line text-ink-2">{text}</p>
            </div>
            <Link href={href} aria-label={editLabel} className="btn btn--tertiary btn--sm">
                <Icon name="edit" size={18} />
                <span>{t('review.edit')}</span>
            </Link>
        </div>
    );

    return (
        <StorefrontLayout meta={meta}>
            <div className="v3 v3-checkout mx-auto max-w-[1180px] px-4 py-6 @3xl:px-8 @3xl:py-10">
                <CheckoutTopBar href="/checkout/payment" label={t('checkout.back_to_payment')} />
                <CheckoutStepper step={3} />
                <SummaryDisclosure {...summary} />

                <div className="mt-6 grid gap-10 @4xl:grid-cols-[minmax(0,1fr)_380px]">
                    <div className="max-w-[640px]">
                        <div>
                            <h1 tabIndex={-1} className="mb-6 font-display text-h2 font-semibold focus:outline-none">
                                {t('review.heading')}
                            </h1>

                            {message && (
                                <ErrorBanner className="mb-6">
                                    <p className="text-[15px] font-semibold">{message}</p>
                                </ErrorBanner>
                            )}

                            <div className="divide-y divide-line rounded-panel border border-line bg-surface">
                                {row(t('review.ship_to'), shipLines.join('\n'), '/checkout', t('review.edit_ship_to'))}
                                {row(t('checkout.step.payment'), paymentText, '/checkout/payment', t('review.edit_payment'))}
                                {row(t('review.delivery'), deliveryEstimate, '/checkout', t('review.edit_delivery'))}
                            </div>

                            <form
                                method="post"
                                action="/checkout/place"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    place();
                                }}
                            >
                                <button type="submit" className="btn btn--primary btn--lg mt-6" disabled={placing} aria-busy={placing || undefined}>
                                    <span className="inline-flex items-center gap-2">
                                        {placing ? (
                                            <>
                                                <Spinner />
                                                <span>{t('checkout.placing')}</span>
                                            </>
                                        ) : (
                                            <>
                                                <Icon name="lock" size={20} />
                                                <span>{t('review.place_order', { amount: money(totalCentavos) })}</span>
                                            </>
                                        )}
                                    </span>
                                </button>
                                {placing && (
                                    <p className="mt-4 flex items-center gap-3 text-small text-ink-2" role="status">
                                        <span>{t('review.placing')}</span>
                                    </p>
                                )}
                            </form>
                        </div>
                    </div>

                    <SummaryAside {...summary} />
                </div>
            </div>
        </StorefrontLayout>
    );
}
