import { router } from '@inertiajs/react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Icon from '@/components/Icon';
import { CheckoutActions, CheckoutShell, CheckoutTitle, CopyButton, ErrorBanner, FieldError, Spinner, useCheckoutFocus } from '@/components/checkout/CheckoutParts';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Cart, Meta } from '@/types';

type Method = 'cod' | 'transfer' | 'card';

/** Card number in groups of four as it is typed (the server ignores the spaces). */
function formatCardNumber(value: string): string {
    return value
        .replace(/\D/g, '')
        .slice(0, 19)
        .replace(/(\d{4})(?=\d)/g, '$1 ');
}

/** MM/YY with valid month 01-12 and slash added after the month; deleting back over the slash removes it. */
function formatExpiry(value: string, previous: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    if (value.length < previous.length && previous.endsWith('/') && digits.length === 2) {
        return digits.slice(0, 1);
    }
    if (digits.length === 0) {
        return '';
    }
    // A leading 2-9 can only be a single-digit month (02-09).
    if (digits.length === 1) {
        return digits[0] > '1' ? `0${digits[0]}/` : digits;
    }
    const normalized = digits[0] > '1' ? `0${digits}`.slice(0, 4) : digits;
    const month = Number(normalized.slice(0, 2));
    if (month === 0 || month > 12) {
        return normalized.slice(0, 1);
    }
    return `${normalized.slice(0, 2)}/${normalized.slice(2)}`;
}
type Errors = Partial<Record<'method' | 'sender_reference' | 'proof' | 'card_number' | 'expiry' | 'cvc', string>>;

type Props = {
    meta: Meta;
    checkoutCart: Cart;
    shipping: { name?: string; region?: string };
    regions: Record<string, string>;
    shippingFeeCentavos: number;
    totalCentavos: number;
    method: Method | '';
    senderReference: string;
    transferAccounts: { provider: string; account_name: string; account_number: string }[];
    errors: Errors;
    message: string | null;
};

/**
 * Checkout step 2 (R14–R15): cash on delivery, bank/e-wallet transfer with a
 * reference and proof image, or the simulated card. Card details stay in
 * this page only: they are sent once and cleared, never stored.
 */
export default function CheckoutPayment(props: Props) {
    const { meta, checkoutCart, shipping, regions, shippingFeeCentavos, totalCentavos, transferAccounts, errors, message } = props;
    const { t } = useT();
    const [method, setMethod] = useState<Method | ''>(props.method || 'card');
    const [reference, setReference] = useState(props.senderReference);
    const [proof, setProof] = useState<File | null>(null);
    const [card, setCard] = useState({ card_number: '', expiry: '', cvc: '' });
    const [sending, setSending] = useState(false);
    useCheckoutFocus([errors, message]);

    // Card fields never outlive a submission or a return to this page.
    useEffect(() => setCard({ card_number: '', expiry: '', cvc: '' }), [errors, message]);

    // A field's message goes away as soon as the shopper edits that field.
    const [edited, setEdited] = useState<Set<keyof Errors>>(new Set());
    useEffect(() => setEdited(new Set()), [errors]);
    const error = (field: keyof Errors) => (edited.has(field) ? undefined : errors[field]);
    const touch = (field: keyof Errors) => {
        if (errors[field] && !edited.has(field)) {
            setEdited((current) => new Set(current).add(field));
        }
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        const data: Record<string, string | File> = { method };
        if (method === 'transfer') {
            data.sender_reference = reference;
            if (proof) {
                data.proof = proof;
            }
        } else if (method === 'card') {
            Object.assign(data, card);
        }
        router.post('/checkout/payment', data, {
            forceFormData: method === 'transfer',
            onStart: () => setSending(true),
            onFinish: () => {
                setSending(false);
                setCard({ card_number: '', expiry: '', cvc: '' });
            },
        });
    };

    const regionLabel = regions[shipping.region ?? ''] ?? '';
    const summary = { cart: checkoutCart, step: 2, regionLabel, shippingFeeCentavos, totalCentavos };
    const described = (...ids: (string | false | undefined)[]) => ids.filter(Boolean).join(' ') || undefined;
    const radio = (value: Method, panel?: string) => ({
        id: `pm-${value}`,
        type: 'radio' as const,
        name: 'method',
        value,
        className: 'check mt-0.5',
        checked: method === value,
        onChange: () => {
            setMethod(value);
            touch('method');
        },
        'aria-invalid': error('method') ? true : undefined,
        'aria-controls': panel,
        'aria-expanded': panel ? method === value : undefined,
    });

    const methodRow = (value: Method, icon: 'cash' | 'bank' | 'card', title: string, hint: string | null, panel?: ReactNode) => (
        <div className={`hx-method${method === value ? ' is-selected' : ''}`}>
            <label htmlFor={`pm-${value}`} className="hx-method__head">
                <input {...radio(value, panel ? `pm-${value}-panel` : undefined)} />
                <span className="hx-method__text">
                    <span className="hx-method__title">{title}</span>
                    {hint && <span className="hx-method__hint">{hint}</span>}
                </span>
                <Icon name={icon} size={24} className="hx-method__icon" />
            </label>
            {panel && (
                <div id={`pm-${value}-panel`} className="hx-method__panel" hidden={method !== value}>
                    {panel}
                </div>
            )}
        </div>
    );

    const cardPanel = (
        <>
            <div className="grid gap-5 @2xl:grid-cols-2">
                <div className="@2xl:col-span-2">
                    <label htmlFor="p-holder" className="field-label">
                        {t('payment.card_name')}
                    </label>
                    <div className="relative">
                        <input id="p-holder" autoComplete="off" readOnly className="input" value={shipping.name ?? ''} />
                    </div>
                </div>
                <div className="@2xl:col-span-2">
                    <label htmlFor="p-card" className="field-label">
                        {t('payment.card_number')}
                        <span className="ml-1 text-error" aria-hidden="true">
                            *
                        </span>
                    </label>
                    <div className="relative">
                        <input
                            id="p-card"
                            name="card_number"
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder={t('payment.card_number_placeholder')}
                            required
                            aria-required="true"
                            className="input"
                            value={card.card_number}
                            onChange={(event) => {
                                setCard({ ...card, card_number: formatCardNumber(event.target.value) });
                                touch('card_number');
                            }}
                            aria-invalid={error('card_number') ? true : undefined}
                            aria-describedby={error('card_number') ? 'p-card-err' : undefined}
                            style={{ paddingRight: 48 }}
                        />
                        <Icon name="card" size={22} className="hx-field-icon" />
                    </div>
                    <FieldError id="p-card-err" text={error('card_number')} />
                </div>
                <div>
                    <label htmlFor="p-exp" className="field-label">
                        {t('payment.expiry')}
                        <span className="ml-1 text-error" aria-hidden="true">
                            *
                        </span>
                    </label>
                    <div className="relative">
                        <input
                            id="p-exp"
                            name="expiry"
                            placeholder={t('payment.expiry_placeholder')}
                            inputMode="numeric"
                            maxLength={5}
                            autoComplete="off"
                            required
                            aria-required="true"
                            className="input"
                            value={card.expiry}
                            onChange={(event) => {
                                setCard({ ...card, expiry: formatExpiry(event.target.value, card.expiry) });
                                touch('expiry');
                            }}
                            aria-invalid={error('expiry') ? true : undefined}
                            aria-describedby={error('expiry') ? 'p-exp-err' : undefined}
                        />
                    </div>
                    <FieldError id="p-exp-err" text={error('expiry')} />
                </div>
                <div>
                    <label htmlFor="p-cvc" className="field-label">
                        {t('payment.cvc')}
                        <span className="ml-1 text-error" aria-hidden="true">
                            *
                        </span>
                    </label>
                    <div className="relative">
                        <input
                            id="p-cvc"
                            name="cvc"
                            inputMode="numeric"
                            maxLength={4}
                            placeholder={t('payment.cvc_placeholder')}
                            autoComplete="off"
                            required
                            aria-required="true"
                            className="input"
                            value={card.cvc}
                            onChange={(event) => {
                                setCard({ ...card, cvc: event.target.value.replace(/\D/g, '').slice(0, 4) });
                                touch('cvc');
                            }}
                            aria-invalid={error('cvc') ? true : undefined}
                            aria-describedby={error('cvc') ? 'p-cvc-err' : undefined}
                        />
                    </div>
                    <FieldError id="p-cvc-err" text={error('cvc')} />
                </div>
            </div>

            <p className="mt-4 flex items-center gap-2 text-caption text-ink-2">
                <Icon name="lock" size={16} /> {t('payment.card_not_stored')}
            </p>
        </>
    );

    const transferPanel = (
        <>
            <p className="text-small">
                {t('payment.amount_to_send')} <strong className="font-semibold tabular-nums">{money(totalCentavos)}</strong>
            </p>
            <ul className="mt-3 divide-y divide-line rounded-control border border-line bg-page">
                {transferAccounts.map((account) => (
                    <li key={account.account_number} className="flex items-center justify-between gap-3 px-3 py-2.5">
                        <span className="min-w-0 text-small">
                            <span className="block font-semibold">{account.provider}</span>
                            <span className="block text-ink-2">{account.account_name}</span>
                            <span className="block font-mono text-ink">{account.account_number}</span>
                        </span>
                        <CopyButton text={account.account_number} label={t('payment.copy_account', { provider: account.provider })} className="btn btn--tertiary btn--sm" />
                    </li>
                ))}
            </ul>

            <div className="mt-5">
                <label htmlFor="p-sender" className="field-label">
                    {t('payment.sender_reference')}
                    <span className="ml-1 text-error" aria-hidden="true">
                        *
                    </span>
                </label>
                <input
                    id="p-sender"
                    name="sender_reference"
                    maxLength={64}
                    autoComplete="off"
                    placeholder={t('payment.sender_reference_placeholder')}
                    className="input"
                    value={reference}
                    onChange={(event) => {
                        setReference(event.target.value);
                        touch('sender_reference');
                    }}
                    aria-invalid={error('sender_reference') ? true : undefined}
                    aria-describedby={error('sender_reference') ? 'p-sender-err' : undefined}
                />
                <FieldError id="p-sender-err" text={error('sender_reference')} />
            </div>

            <div className="mt-5">
                <span id="p-proof-label" className="field-label">
                    {t('payment.proof')}
                    <span className="ml-1 text-error" aria-hidden="true">
                        *
                    </span>
                </span>
                <div className="flex flex-wrap items-center gap-3">
                    <label className="btn btn--secondary btn--sm">
                        <Icon name="upload" size={18} />
                        <span>{t('payment.upload_receipt')}</span>
                        <input
                            type="file"
                            name="proof"
                            accept="image/jpeg,image/png,image/webp"
                            className="sr-only"
                            aria-labelledby="p-proof-label"
                            aria-describedby={described('p-proof-hint', error('proof') && 'p-proof-err')}
                            aria-invalid={error('proof') ? true : undefined}
                            onChange={(event) => {
                                setProof(event.target.files?.[0] ?? null);
                                touch('proof');
                            }}
                        />
                    </label>
                    <span id="p-proof-hint" className="text-caption text-ink-2">
                        {proof ? proof.name : t('payment.proof_hint')}
                    </span>
                </div>
                <FieldError id="p-proof-err" text={error('proof')} />
            </div>
        </>
    );

    return (
        <CheckoutShell meta={meta} step={2} summary={summary}>
            <form method="post" action="/checkout/payment" encType="multipart/form-data" noValidate autoComplete="off" aria-labelledby="pay-h" onSubmit={submit}>
                <CheckoutTitle id="pay-h">{t('checkout.step.payment')}</CheckoutTitle>

                <fieldset className="hx-section" aria-describedby={error('method') ? 'pm-err' : undefined}>
                    <legend className="sr-only">{t('payment.method_legend')}</legend>
                    {error('method') && (
                        <p id="pm-err" className="mb-3 flex items-start gap-1.5 text-[13px] font-medium text-error">
                            <Icon name="alert" size={16} className="mt-0.5 flex-none" />
                            {error('method')}
                        </p>
                    )}
                    <div className="hx-methods">
                        {methodRow('card', 'card', t('method.card'), null, cardPanel)}
                        {methodRow('transfer', 'bank', t('method.transfer'), t('payment.transfer_hint'), transferPanel)}
                        {methodRow('cod', 'cash', t('method.cod'), t('payment.cod_hint', { amount: money(totalCentavos) }))}
                    </div>
                </fieldset>

                {message && (
                    <ErrorBanner className="mt-4">
                        <p className="text-[15px] font-semibold">{message}</p>
                    </ErrorBanner>
                )}

                <CheckoutActions back={{ href: '/checkout', label: t('checkout.back_to_shipping') }}>
                    <button type="submit" className="btn btn--primary btn--lg hx-primary" disabled={sending} aria-busy={sending || undefined}>
                        <span className="inline-flex items-center gap-2">
                            {sending ? (
                                <>
                                    <Spinner />
                                    <span>{t(method === 'card' ? 'checkout.processing' : 'checkout.saving')}</span>
                                </>
                            ) : (
                                <>
                                    <span>{t('payment.review_order')}</span>
                                    <Icon name="arrow-right" size={20} />
                                </>
                            )}
                        </span>
                    </button>
                </CheckoutActions>
                {sending && method === 'card' && (
                    <p className="mt-4 flex items-center gap-3 text-small text-ink-2" role="status">
                        <span className="flex h-8 w-16 flex-col justify-between" aria-hidden="true">
                            <span className="block h-1.5 origin-left rounded-sm bg-action" style={{ animation: 'habi-weave-load 1.2s 0s var(--ease-weave) infinite' }} />
                            <span className="block h-1.5 origin-left rounded-sm bg-yellow-400" style={{ animation: 'habi-weave-load 1.2s 0.15s var(--ease-weave) infinite' }} />
                            <span className="block h-1.5 origin-left rounded-sm bg-green-700" style={{ animation: 'habi-weave-load 1.2s 0.3s var(--ease-weave) infinite' }} />
                        </span>
                        <span>{t('payment.processing')}</span>
                    </p>
                )}
            </form>
        </CheckoutShell>
    );
}
