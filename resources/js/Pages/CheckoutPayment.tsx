import { router } from '@inertiajs/react';
import { useEffect, useState, type FormEvent } from 'react';
import Icon from '@/components/Icon';
import {
    CheckoutStepper,
    CheckoutTopBar,
    CopyButton,
    ErrorBanner,
    FieldError,
    Spinner,
    SummaryAside,
    SummaryDisclosure,
    useCheckoutFocus,
} from '@/components/checkout/CheckoutParts';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Cart, Meta } from '@/types';

type Method = 'cod' | 'transfer' | 'card';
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
        onChange: () => setMethod(value),
        'aria-invalid': errors.method ? true : undefined,
        'aria-controls': panel,
        'aria-expanded': panel ? method === value : undefined,
    });

    return (
        <StorefrontLayout meta={meta}>
            <div className="v3 v3-checkout mx-auto max-w-[1180px] px-4 py-6 @3xl:px-8 @3xl:py-10">
                <CheckoutTopBar href="/checkout" label={t('checkout.back_to_shipping')} />
                <CheckoutStepper step={2} />
                <SummaryDisclosure {...summary} />

                <div className="mt-6 grid gap-10 @4xl:grid-cols-[minmax(0,1fr)_380px]">
                    <div className="max-w-[640px]">
                        <form method="post" action="/checkout/payment" encType="multipart/form-data" noValidate autoComplete="off" aria-labelledby="pay-h" onSubmit={submit}>
                            <h1 id="pay-h" tabIndex={-1} className="mb-4 font-display text-h2 font-semibold focus:outline-none">
                                {t('checkout.step.payment')}
                            </h1>

                            <fieldset aria-describedby={errors.method ? 'pm-err' : undefined}>
                                <legend className="sr-only">{t('payment.method_legend')}</legend>
                                {errors.method && (
                                    <p id="pm-err" className="mb-3 flex items-start gap-1.5 text-[13px] font-medium text-error">
                                        <Icon name="alert" size={16} className="mt-0.5 flex-none" />
                                        {errors.method}
                                    </p>
                                )}
                                <div className="grid gap-3">
                                    <div className="rounded-panel border border-line bg-surface">
                                        <label htmlFor="pm-cod" className="flex cursor-pointer items-start gap-3 p-4">
                                            <input {...radio('cod')} />
                                            <span className="min-w-0">
                                                <span className="block text-[15px] font-semibold">{t('method.cod')}</span>
                                                <span className="mt-0.5 block text-small text-ink-2">{t('payment.cod_hint', { amount: money(totalCentavos) })}</span>
                                            </span>
                                        </label>
                                    </div>

                                    <div className="rounded-panel border border-line bg-surface">
                                        <label htmlFor="pm-transfer" className="flex cursor-pointer items-start gap-3 p-4">
                                            <input {...radio('transfer', 'pm-transfer-panel')} />
                                            <span className="min-w-0">
                                                <span className="block text-[15px] font-semibold">{t('method.transfer')}</span>
                                                <span className="mt-0.5 block text-small text-ink-2">{t('payment.transfer_hint')}</span>
                                            </span>
                                        </label>
                                        <div id="pm-transfer-panel" className="border-t border-line p-4" hidden={method !== 'transfer'}>
                                            <p className="text-small">
                                                {t('payment.amount_to_send')} <strong className="font-semibold tabular-nums">{money(totalCentavos)}</strong>
                                            </p>
                                            <ul className="mt-3 divide-y divide-line rounded-control border border-line bg-page">
                                                {transferAccounts.map((account) => (
                                                    <li key={account.account_number} className="flex items-center justify-between gap-3 px-3 py-2.5">
                                                        <span className="min-w-0 text-small">
                                                            <span className="block font-semibold">{account.provider}</span>
                                                            <span className="block text-ink-2">
                                                                {account.account_name} · <span className="font-mono text-ink">{account.account_number}</span>
                                                            </span>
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
                                                    className="input"
                                                    value={reference}
                                                    onChange={(event) => setReference(event.target.value)}
                                                    aria-invalid={errors.sender_reference ? true : undefined}
                                                    aria-describedby={described('p-sender-hint', errors.sender_reference && 'p-sender-err')}
                                                />
                                                <p id="p-sender-hint" className="field-hint">
                                                    {t('payment.sender_reference_hint')}
                                                </p>
                                                <FieldError id="p-sender-err" text={errors.sender_reference} />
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
                                                            aria-describedby={described('p-proof-hint', errors.proof && 'p-proof-err')}
                                                            aria-invalid={errors.proof ? true : undefined}
                                                            onChange={(event) => setProof(event.target.files?.[0] ?? null)}
                                                        />
                                                    </label>
                                                    <span id="p-proof-hint" className="text-caption text-ink-2">
                                                        {proof ? proof.name : t('payment.proof_hint')}
                                                    </span>
                                                </div>
                                                <FieldError id="p-proof-err" text={errors.proof} />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="rounded-panel border border-line bg-surface">
                                        <label htmlFor="pm-card" className="flex cursor-pointer items-start gap-3 p-4">
                                            <input {...radio('card', 'pm-card-panel')} />
                                            <span className="min-w-0">
                                                <span className="block text-[15px] font-semibold">{t('method.card')}</span>
                                                <span className="mt-0.5 block text-small text-ink-2">{t('payment.card_hint')}</span>
                                            </span>
                                        </label>
                                        <div id="pm-card-panel" className="border-t border-line p-4" hidden={method !== 'card'}>
                                            <div className="grid gap-5 @2xl:grid-cols-2">
                                                <div className="@2xl:col-span-2">
                                                    <label htmlFor="p-holder" className="field-label">
                                                        {t('payment.card_name')}
                                                    </label>
                                                    <div className="relative">
                                                        <input id="p-holder" autoComplete="off" readOnly className="input" value={shipping.name ?? ''} aria-describedby="p-holder-hint" />
                                                    </div>
                                                    <p id="p-holder-hint" className="field-hint">
                                                        {t('payment.card_name_hint')}
                                                    </p>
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
                                                            onChange={(event) => setCard({ ...card, card_number: event.target.value })}
                                                            aria-invalid={errors.card_number ? true : undefined}
                                                            aria-describedby={described('p-card-hint', errors.card_number && 'p-card-err')}
                                                        />
                                                    </div>
                                                    <p id="p-card-hint" className="field-hint">
                                                        {t('payment.card_number_hint')}
                                                    </p>
                                                    <FieldError id="p-card-err" text={errors.card_number} />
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
                                                            autoComplete="off"
                                                            required
                                                            aria-required="true"
                                                            className="input"
                                                            value={card.expiry}
                                                            onChange={(event) => setCard({ ...card, expiry: event.target.value })}
                                                            aria-invalid={errors.expiry ? true : undefined}
                                                            aria-describedby={errors.expiry ? 'p-exp-err' : undefined}
                                                        />
                                                    </div>
                                                    <FieldError id="p-exp-err" text={errors.expiry} />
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
                                                            autoComplete="off"
                                                            required
                                                            aria-required="true"
                                                            className="input"
                                                            value={card.cvc}
                                                            onChange={(event) => setCard({ ...card, cvc: event.target.value })}
                                                            aria-invalid={errors.cvc ? true : undefined}
                                                            aria-describedby={described('p-cvc-hint', errors.cvc && 'p-cvc-err')}
                                                        />
                                                    </div>
                                                    <p id="p-cvc-hint" className="field-hint">
                                                        {t('payment.cvc_hint')}
                                                    </p>
                                                    <FieldError id="p-cvc-err" text={errors.cvc} />
                                                </div>
                                            </div>

                                            <p className="mt-4 flex items-center gap-2 text-caption text-ink-2">
                                                <Icon name="lock" size={16} /> {t('payment.card_not_stored')}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </fieldset>

                            {message && (
                                <ErrorBanner className="mt-4">
                                    <p className="text-[15px] font-semibold">{message}</p>
                                </ErrorBanner>
                            )}

                            <button type="submit" className="btn btn--primary btn--lg mt-6" disabled={sending} aria-busy={sending || undefined}>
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
                    </div>

                    <SummaryAside {...summary} />
                </div>
            </div>
        </StorefrontLayout>
    );
}
