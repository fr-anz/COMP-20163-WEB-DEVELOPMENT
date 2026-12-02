import { router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import Icon from '@/components/Icon';
import { CheckoutStepper, CheckoutTopBar, ErrorBanner, FieldError, SummaryAside, SummaryDisclosure, useCheckoutFocus } from '@/components/checkout/CheckoutParts';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { useT } from '@/lib/i18n';
import type { Cart, Meta } from '@/types';

type Shipping = Record<'name' | 'email' | 'phone' | 'address1' | 'address2' | 'city' | 'postal_code' | 'region', string>;

type Props = {
    meta: Meta;
    checkoutCart: Cart;
    shipping: Partial<Shipping>;
    regions: Record<string, string>;
    shippingFeeCentavos: number;
    totalCentavos: number;
    errors: Partial<Shipping>;
};

const FIELDS: (keyof Shipping)[] = ['name', 'email', 'phone', 'address1', 'address2', 'city', 'postal_code', 'region'];

/** Checkout step 1: contact and delivery address (R12–R13). */
export default function CheckoutShipping({ meta, checkoutCart, shipping, regions, shippingFeeCentavos, totalCentavos, errors }: Props) {
    const { t } = useT();
    const [form, setForm] = useState<Shipping>(() => Object.fromEntries(FIELDS.map((field) => [field, shipping[field] ?? ''])) as Shipping);
    const [sending, setSending] = useState(false);
    useCheckoutFocus([errors]);

    const set = (field: keyof Shipping) => (event: { target: { value: string } }) => setForm({ ...form, [field]: event.target.value });
    const submit = (event: FormEvent) => {
        event.preventDefault();
        router.post('/checkout/shipping', form, { onStart: () => setSending(true), onFinish: () => setSending(false) });
    };
    const described = (field: keyof Shipping, hint?: boolean) =>
        [hint ? `s-${field}-hint` : '', errors[field] ? `s-${field}-err` : ''].filter(Boolean).join(' ') || undefined;

    const input = (field: keyof Shipping, props: Record<string, unknown> = {}, required = true, hint?: string) => (
        <>
            <label htmlFor={`s-${field}`} className="field-label">
                {t(`checkout.field.${field}`)}
                {required && (
                    <span className="ml-1 text-error" aria-hidden="true">
                        *
                    </span>
                )}
            </label>
            <div className="relative">
                <input
                    id={`s-${field}`}
                    name={field}
                    className="input"
                    value={form[field]}
                    onChange={set(field)}
                    required={required}
                    aria-required={required || undefined}
                    aria-invalid={errors[field] ? true : undefined}
                    aria-describedby={described(field, hint !== undefined)}
                    {...props}
                />
            </div>
            {hint !== undefined && (
                <p id={`s-${field}-hint`} className="field-hint">
                    {hint}
                </p>
            )}
            <FieldError id={`s-${field}-err`} text={errors[field]} />
        </>
    );

    const summary = { cart: checkoutCart, step: 1, regionLabel: '', shippingFeeCentavos, totalCentavos };

    return (
        <StorefrontLayout meta={meta}>
            <div className="v3 v3-checkout mx-auto max-w-[1180px] px-4 py-6 @3xl:px-8 @3xl:py-10">
                <CheckoutTopBar href="/cart" label={t('checkout.back_to_bag')} />
                <CheckoutStepper step={1} />
                <SummaryDisclosure {...summary} />

                <div className="mt-6 grid gap-10 @4xl:grid-cols-[minmax(0,1fr)_380px]">
                    <div className="max-w-[640px]">
                        <form method="post" action="/checkout/shipping" noValidate aria-labelledby="ship-h" onSubmit={submit}>
                            <h1 id="ship-h" tabIndex={-1} className="mb-6 font-display text-h2 font-semibold focus:outline-none">
                                {t('checkout.shipping_heading')}
                            </h1>

                            {Object.keys(errors).length > 0 && (
                                <ErrorBanner className="mb-6">
                                    <p className="text-[15px] font-semibold">{t('checkout.check_fields')}</p>
                                    <ul className="mt-1 space-y-1 text-small">
                                        {FIELDS.filter((field) => errors[field]).map((field) => (
                                            <li key={field}>
                                                <a href={`#s-${field}`} className="underline underline-offset-2">
                                                    {errors[field]}
                                                </a>
                                            </li>
                                        ))}
                                    </ul>
                                </ErrorBanner>
                            )}

                            <div className="grid gap-5 @2xl:grid-cols-2">
                                <div className="@2xl:col-span-2">{input('name', { autoComplete: 'name' })}</div>
                                <div>{input('email', { autoComplete: 'email', type: 'email' })}</div>
                                <div>{input('phone', { autoComplete: 'tel', type: 'tel', placeholder: t('checkout.phone_placeholder') })}</div>
                                <div className="@2xl:col-span-2">{input('address1', { autoComplete: 'street-address' }, true, t('checkout.address1_hint'))}</div>
                                <div className="@2xl:col-span-2">{input('address2', { autoComplete: 'address-line2' }, false, t('checkout.address2_hint'))}</div>
                                <div>{input('city', { autoComplete: 'address-level2' })}</div>
                                <div>{input('postal_code', { inputMode: 'numeric', maxLength: 10, autoComplete: 'postal-code' })}</div>
                                <div className="@2xl:col-span-2">
                                    <label htmlFor="s-region" className="field-label">
                                        {t('checkout.field.region')}
                                        <span className="ml-1 text-error" aria-hidden="true">
                                            *
                                        </span>
                                    </label>
                                    <select
                                        id="s-region"
                                        name="region"
                                        required
                                        aria-required="true"
                                        className="input"
                                        value={form.region}
                                        onChange={set('region')}
                                        aria-invalid={errors.region ? true : undefined}
                                        aria-describedby={described('region', true)}
                                    >
                                        <option value="">{t('checkout.choose_region')}</option>
                                        {Object.entries(regions).map(([key, label]) => (
                                            <option key={key} value={key}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                    <p id="s-region-hint" className="field-hint">
                                        {t('checkout.region_hint')}
                                    </p>
                                    <FieldError id="s-region-err" text={errors.region} />
                                </div>
                            </div>

                            <button type="submit" className="btn btn--primary btn--lg mt-6" disabled={sending}>
                                <span>{t('checkout.continue_to_payment')}</span>
                                <Icon name="arrow-right" size={20} />
                            </button>
                        </form>
                    </div>

                    <SummaryAside {...summary} />
                </div>
            </div>
        </StorefrontLayout>
    );
}
