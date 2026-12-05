import { router } from '@inertiajs/react';
import { useEffect, useState, type FormEvent } from 'react';
import { ErrorBanner, FieldError, useCheckoutFocus } from '@/components/checkout/CheckoutParts';
import Icon from '@/components/Icon';
import { PaymentChip, StatusChip, useOrderLabels } from '@/components/OrderLabels';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Meta, Order } from '@/types';

/** The four steps shown in the tracker; "packed" counts as confirmed. */
const STEP_ORDER = ['pending', 'confirmed', 'shipped', 'delivered'];

type Props = {
    meta: Meta;
    regions: Record<string, string>;
    reference: string;
    email: string;
    errors: { reference?: string; email?: string };
    message: string | null;
    order: Order | null;
};

/** Track an order with its reference and checkout email (R16), Figma HABI v3: lookup card, then the status card with a four-step tracker. */
export default function Track({ meta, regions, reference, email, errors, message, order }: Props) {
    const { t } = useT();
    const labels = useOrderLabels();
    const [form, setForm] = useState({ reference, email });
    const [sending, setSending] = useState(false);
    useCheckoutFocus([errors, message]);

    // A field's message goes away as soon as the shopper edits that field.
    const [edited, setEdited] = useState<Set<'reference' | 'email'>>(new Set());
    useEffect(() => setEdited(new Set()), [errors]);
    const error = (field: 'reference' | 'email') => (edited.has(field) ? undefined : errors[field]);
    const touch = (field: 'reference' | 'email') => {
        if (errors[field] && !edited.has(field)) {
            setEdited(new Set(edited).add(field));
        }
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        router.post('/track', form, { preserveScroll: true, onStart: () => setSending(true), onFinish: () => setSending(false) });
    };
    const events = order?.events ?? [];

    const statusAt = (status: string) => events.find((event) => event.field === 'status' && event.new_value === status);
    const current = order ? STEP_ORDER.indexOf(order.status === 'packed' ? 'confirmed' : order.status) : -1;
    const stopped = order !== null && (order.status === 'rejected' || order.status === 'cancelled');

    return (
        <StorefrontLayout meta={meta} activeNav="track">
            <div className="v3 v3-page v3-track-page">
                <div className="v3-track">
                    <h1 className="sr-only">{t('nav.track')}</h1>

                    <form method="post" action="/track" noValidate className="v3-panel v3-track__lookup" aria-labelledby="track-h" onSubmit={submit}>
                        <h2 id="track-h" tabIndex={-1} className="v3-panel__title focus:outline-none">
                            {t('track.heading')}
                        </h2>
                        <p className="v3-panel__lead">{t('track.intro')}</p>

                        {message && (
                            <ErrorBanner className="mt-6">
                                <p className="text-[15px] font-semibold">{message}</p>
                            </ErrorBanner>
                        )}

                        <div className="v3-track__fields">
                            <div className="v3-track__ref">
                                <label htmlFor="t-ref" className="field-label">
                                    {t('order.reference')}
                                    <span className="ml-1 text-error" aria-hidden="true">
                                        *
                                    </span>
                                </label>
                                <input
                                    id="t-ref"
                                    name="reference"
                                    className="input"
                                    autoComplete="off"
                                    autoCapitalize="characters"
                                    spellCheck={false}
                                    placeholder={t('track.reference_placeholder')}
                                    value={form.reference}
                                    onChange={(event) => {
                                        setForm({ ...form, reference: event.target.value });
                                        touch('reference');
                                    }}
                                    aria-invalid={error('reference') ? true : undefined}
                                    aria-describedby={error('reference') ? 't-ref-err' : undefined}
                                />
                                <FieldError id="t-ref-err" text={error('reference')} />
                            </div>
                            <div className="v3-track__email">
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
                                    onChange={(event) => {
                                        setForm({ ...form, email: event.target.value });
                                        touch('email');
                                    }}
                                    aria-describedby={error('email') ? 't-email-err' : undefined}
                                    aria-invalid={error('email') ? true : undefined}
                                />
                                <FieldError id="t-email-err" text={error('email')} />
                            </div>
                            <button type="submit" className="btn btn--primary btn--lg v3-track__submit" disabled={sending} aria-busy={sending || undefined}>
                                <span>{t('nav.track')}</span>
                                <Icon name="arrow-right" size={20} />
                            </button>
                        </div>
                    </form>

                    {order && (
                        <section className="v3-panel v3-track__status" aria-labelledby="result-h">
                            <div className="v3-track__head">
                                <div>
                                    <p className="v3-overline v3-overline--rust">{t('track.order_status')}</p>
                                    <h2 id="result-h" className="v3-track__number">
                                        {order.order_number}
                                    </h2>
                                </div>
                                <div className="v3-track__chips">
                                    <StatusChip status={order.status} />
                                    <PaymentChip status={order.payment_status} />
                                </div>
                            </div>

                            {stopped ? (
                                order.status === 'rejected' && order.rejection_reason && (
                                    <div className="v3-track__stopped">
                                        <p>
                                            <span className="font-semibold">{t('track.reason')}: </span>
                                            {order.rejection_reason}
                                        </p>
                                    </div>
                                )
                            ) : (
                                <ol className="v3-steps" aria-label={t('track.history')}>
                                    {STEP_ORDER.map((step, index) => {
                                        const reached = index <= current;
                                        const event = statusAt(step) ?? (step === 'confirmed' ? statusAt('packed') : undefined);
                                        return (
                                            <li key={step} className={`v3-step${reached ? ' is-done' : ''}${index === current ? ' is-current' : ''}`} aria-current={index === current ? 'step' : undefined}>
                                                <span className="v3-step__row">
                                                    <span className="v3-step__num">{index + 1}</span>
                                                    <span className="v3-step__label">{labels.status(step)}</span>
                                                </span>
                                                {event && (
                                                    <time dateTime={event.time_iso} className="v3-step__time">
                                                        {event.time_label}
                                                    </time>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ol>
                            )}

                            <div className="v3-track__summary">
                                <ul className="v3-track__items">
                                    {order.items.map((item, index) => (
                                        <li key={index}>
                                            <span className="v3-track__item-name">{item.name_snapshot}</span>
                                            <span className="v3-track__item-meta">
                                                {t('track.qty', { qty: item.qty })}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                <dl className="v3-track__region">
                                    <dt className="v3-overline">{t('track.delivering_to')}</dt>
                                    <dd className="v3-track__place">
                                        {order.shipping_city}, {regions[order.shipping_region] ?? order.shipping_region}
                                    </dd>
                                    <dd className="v3-track__item-meta">{labels.method(order.payment_method)}</dd>
                                    <dd className="v3-track__item-meta">{money(order.total_centavos)}</dd>
                                </dl>
                            </div>
                        </section>
                    )}
                </div>
            </div>
        </StorefrontLayout>
    );
}
