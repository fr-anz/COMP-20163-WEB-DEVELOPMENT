import { router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import Icon, { type IconName } from '@/components/Icon';
import { ErrorBanner, FieldError, useCheckoutFocus } from '@/components/checkout/CheckoutParts';
import { PaymentChip, STATUSES, StatusChip, useOrderLabels } from '@/components/OrderLabels';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { money } from '@/lib/format';
import { useT, withElements } from '@/lib/i18n';
import type { Meta, Order } from '@/types';

const STEP_ICONS: Record<string, IconName> = {
    pending: 'orders',
    confirmed: 'check',
    packed: 'box',
    shipped: 'truck',
    delivered: 'home',
    rejected: 'close',
    cancelled: 'close',
};

type Props = {
    meta: Meta;
    regions: Record<string, string>;
    reference: string;
    email: string;
    errors: { reference?: string; email?: string };
    message: string | null;
    order: Order | null;
};

/** Track an order with its reference and checkout email (R16). */
export default function Track({ meta, regions, reference, email, errors, message, order }: Props) {
    const { t } = useT();
    const labels = useOrderLabels();
    const [form, setForm] = useState({ reference, email });
    const [sending, setSending] = useState(false);
    useCheckoutFocus([errors, message]);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        router.post('/track', form, { preserveScroll: true, onStart: () => setSending(true), onFinish: () => setSending(false) });
    };
    const events = order?.events ?? [];

    return (
        <StorefrontLayout meta={meta} activeNav="track">
            <div className="mx-auto max-w-[720px] px-4 py-10 @3xl:py-16">
                <div className="mx-auto max-w-[520px] overflow-hidden rounded-panel border border-line bg-surface">
                    <div className="h-3" aria-hidden="true">
                        <img src="/assets/img/reference/footer-selvedge.svg" alt="" className="block h-full w-full" />
                    </div>
                    <form method="post" action="/track" noValidate className="p-6 @3xl:p-8" aria-labelledby="track-h" onSubmit={submit}>
                        <h1 id="track-h" tabIndex={-1} className="font-display text-h2 font-semibold focus:outline-none">
                            {t('track.heading')}
                        </h1>

                        {message && (
                            <ErrorBanner className="mt-4">
                                <p className="text-[15px] font-semibold">{message}</p>
                            </ErrorBanner>
                        )}

                        <div className="mt-5 grid gap-5">
                            <div>
                                <label htmlFor="t-ref" className="field-label">
                                    {t('order.reference')}
                                    <span className="ml-1 text-error" aria-hidden="true">
                                        *
                                    </span>
                                </label>
                                <input
                                    id="t-ref"
                                    name="reference"
                                    className="input font-mono"
                                    autoComplete="off"
                                    placeholder={t('track.reference_placeholder')}
                                    value={form.reference}
                                    onChange={(event) => setForm({ ...form, reference: event.target.value })}
                                    aria-invalid={errors.reference ? true : undefined}
                                    aria-describedby={errors.reference ? 't-ref-err' : undefined}
                                />
                                <FieldError id="t-ref-err" text={errors.reference} />
                            </div>
                            <div>
                                <label htmlFor="t-email" className="field-label">
                                    {t('checkout.field.email')}
                                    <span className="ml-1 text-error" aria-hidden="true">
                                        *
                                    </span>
                                </label>
                                <input
                                    id="t-email"
                                    name="email"
                                    type="email"
                                    className="input"
                                    autoComplete="email"
                                    value={form.email}
                                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                                    aria-describedby={errors.email ? 't-email-hint t-email-err' : 't-email-hint'}
                                    aria-invalid={errors.email ? true : undefined}
                                />
                                <p id="t-email-hint" className="field-hint">
                                    {t('track.email_hint')}
                                </p>
                                <FieldError id="t-email-err" text={errors.email} />
                            </div>
                        </div>

                        <button type="submit" className="btn btn--primary btn--lg mt-6" disabled={sending}>
                            <span>{t('footer.track')}</span>
                            <Icon name="arrow-right" size={20} />
                        </button>
                    </form>
                </div>

                {order && (
                    <section className="mt-8 overflow-hidden rounded-panel border border-line bg-surface" aria-labelledby="result-h">
                        <div className="p-6 @3xl:p-10">
                            <h2 id="result-h" className="font-display text-h3 font-semibold">
                                {withElements(t('track.order_heading'), { number: <span className="font-mono">{order.order_number}</span> })}
                            </h2>
                            <div className="mt-3 flex flex-wrap gap-2">
                                <StatusChip status={order.status} />
                                <PaymentChip status={order.payment_status} />
                            </div>

                            <dl className="mt-6 grid gap-3 rounded-control bg-page p-4 text-[15px] @3xl:grid-cols-2">
                                <div>
                                    <dt className="text-caption text-ink-2">{t('order.items')}</dt>
                                    <dd>{order.items.map((item) => `${item.qty} × ${item.name_snapshot}`).join(', ')}</dd>
                                </div>
                                <div>
                                    <dt className="text-caption text-ink-2">{t('track.delivering_to')}</dt>
                                    <dd>
                                        {order.shipping_city}, {regions[order.shipping_region] ?? order.shipping_region}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-caption text-ink-2">{t('checkout.total')}</dt>
                                    <dd className="font-semibold tabular-nums">{money(order.total_centavos)}</dd>
                                </div>
                                <div>
                                    <dt className="text-caption text-ink-2">{t('checkout.step.payment')}</dt>
                                    <dd>{labels.method(order.payment_method)}</dd>
                                </div>
                                {order.status === 'rejected' && order.rejection_reason && (
                                    <div className="@3xl:col-span-2">
                                        <dt className="text-caption text-ink-2">{t('track.reason')}</dt>
                                        <dd>{order.rejection_reason}</dd>
                                    </div>
                                )}
                            </dl>

                            <h3 className="mt-8 text-[15px] font-semibold">{t('track.history')}</h3>
                            <ol className="mt-3 grid gap-4">
                                {events.map((event, index) => {
                                    const latest = index === events.length - 1;
                                    return (
                                        <li key={index} className="flex items-start gap-3" aria-current={latest ? 'step' : undefined}>
                                            <span className={`grid h-7 w-7 flex-none place-items-center rounded-sm ${latest ? 'bg-action text-on-action' : 'bg-inset text-ink-2'}`}>
                                                <Icon name={event.field === 'status' ? (STEP_ICONS[event.new_value] ?? 'info') : 'lock'} size={16} />
                                            </span>
                                            <span className="min-w-0">
                                                <span className={`block text-small ${latest ? 'font-semibold text-ink' : 'text-ink-2'}`}>
                                                    {event.field === 'status'
                                                        ? STATUSES.includes(event.new_value)
                                                            ? t(`track.event.${event.new_value}`)
                                                            : event.new_value
                                                        : t('track.payment_event', { status: labels.payment(event.new_value) })}
                                                </span>
                                                <time dateTime={event.time_iso} className="block text-caption text-ink-2 tabular-nums">
                                                    {event.time_label}
                                                </time>
                                            </span>
                                        </li>
                                    );
                                })}
                            </ol>
                        </div>
                    </section>
                )}
            </div>
        </StorefrontLayout>
    );
}
