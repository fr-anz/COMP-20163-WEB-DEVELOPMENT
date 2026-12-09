import { router } from '@inertiajs/react';
import { useEffect, useState, type FormEvent } from 'react';
import Icon from '@/components/Icon';
import { CheckoutActions, CheckoutShell, CheckoutTitle, FieldError, Spinner, useCheckoutFocus } from '@/components/checkout/CheckoutParts';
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

// Form order: Contact, then Delivery address.
const FIELDS: (keyof Shipping)[] = ['email', 'phone', 'name', 'address1', 'address2', 'city', 'postal_code', 'region'];

/**
 * Keeps the mobile number to what ShippingService accepts: digits, spaces, dashes and brackets
 * (a + only first), and no digits past 11 (09XX XXX XXXX), or 12 with the 63 country code.
 */
const limitPhone = (value: string) => {
    const cleaned = value.replace(/[^\d\s()+-]/g, '').replace(/(?!^)\+/g, '');
    const max = /^\+?63/.test(cleaned) ? 12 : 11;
    let digits = 0;
    return [...cleaned].filter((char) => !/\d/.test(char) || ++digits <= max).join('');
};

/** Checkout step 1: contact and delivery address (R12–R13). */
export default function CheckoutShipping({ meta, checkoutCart, shipping, regions, shippingFeeCentavos, totalCentavos, errors }: Props) {
    const { t } = useT();
    const [form, setForm] = useState<Shipping>(() => Object.fromEntries(FIELDS.map((field) => [field, shipping[field] ?? ''])) as Shipping);
    const [sending, setSending] = useState(false);
    useCheckoutFocus([errors]);

    // Errors come from the server after a submit. A field's message goes away as soon as the
    // shopper edits that field, instead of staying red until the next submit.
    const [edited, setEdited] = useState<Set<keyof Shipping>>(new Set());
    useEffect(() => setEdited(new Set()), [errors]);
    const error = (field: keyof Shipping) => (edited.has(field) ? undefined : errors[field]);

    const set = (field: keyof Shipping) => (event: { target: { value: string } }) => {
        const raw = event.target.value;
        const value = field === 'postal_code' ? raw.replace(/\D/g, '').slice(0, 4) : field === 'phone' ? limitPhone(raw) : raw;
        setForm({ ...form, [field]: value });
        if (errors[field] && !edited.has(field)) {
            setEdited(new Set(edited).add(field));
        }
    };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        router.post('/checkout/shipping', form, { onStart: () => setSending(true), onFinish: () => setSending(false) });
    };
    const described = (field: keyof Shipping) => (error(field) ? `s-${field}-err` : undefined);

    const input = (field: keyof Shipping, props: Record<string, unknown> = {}, required = true) => (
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
                    aria-invalid={error(field) ? true : undefined}
                    aria-describedby={described(field)}
                    {...props}
                />
            </div>
            <FieldError id={`s-${field}-err`} text={error(field)} />
        </>
    );

    const summary = { cart: checkoutCart, step: 1, regionLabel: '', shippingFeeCentavos, totalCentavos };

    return (
        <CheckoutShell meta={meta} step={1} summary={summary}>
            <form method="post" action="/checkout/shipping" noValidate aria-labelledby="ship-h" onSubmit={submit}>
                <CheckoutTitle id="ship-h">{t('checkout.shipping_heading')}</CheckoutTitle>


                <fieldset className="hx-section">
                    <legend className="hx-section__title">{t('checkout.section.contact')}</legend>
                    <div className="hx-grid">
                        <div>{input('email', { autoComplete: 'email', type: 'email' })}</div>
                        <div>{input('phone', { autoComplete: 'tel', type: 'tel', inputMode: 'tel', maxLength: 20, placeholder: t('checkout.phone_placeholder') })}</div>
                    </div>
                </fieldset>

                <fieldset className="hx-section">
                    <legend className="hx-section__title">{t('checkout.section.delivery')}</legend>
                    <div className="hx-grid">
                        <div className="hx-grid__full">{input('name', { autoComplete: 'name' })}</div>
                        <div className="hx-grid__full">{input('address1', { autoComplete: 'street-address', placeholder: t('checkout.address1_hint') })}</div>
                        <div className="hx-grid__full">{input('address2', { autoComplete: 'address-line2', placeholder: t('checkout.address2_hint') }, false)}</div>
                        <div>{input('city', { autoComplete: 'address-level2' })}</div>
                        <div>{input('postal_code', { inputMode: 'numeric', maxLength: 4, autoComplete: 'postal-code' })}</div>
                        <div className="hx-grid__full">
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
                                aria-invalid={error('region') ? true : undefined}
                                aria-describedby={described('region')}
                            >
                                <option value="">{t('checkout.choose_region')}</option>
                                {Object.entries(regions).map(([key, label]) => (
                                    <option key={key} value={key}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                            <FieldError id="s-region-err" text={error('region')} />
                        </div>
                    </div>
                </fieldset>

                <CheckoutActions back={{ href: '/cart', label: t('checkout.back_to_bag') }}>
                    <button type="submit" className="btn btn--primary btn--lg hx-primary" disabled={sending} aria-busy={sending || undefined}>
                        <span className="inline-flex items-center gap-2">
                            {sending ? <Spinner /> : null}
                            <span>{t(sending ? 'checkout.saving' : 'checkout.continue_to_payment')}</span>
                            {!sending && <Icon name="arrow-right" size={20} />}
                        </span>
                    </button>
                </CheckoutActions>
            </form>
        </CheckoutShell>
    );
}
