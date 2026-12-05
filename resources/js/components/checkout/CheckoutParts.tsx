import { Link } from '@inertiajs/react';
import { useEffect, useState, type ReactNode } from 'react';
import Icon from '@/components/Icon';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Cart, Meta } from '@/types';

/** Moves focus to the first invalid field, else to the page heading. */
export function useCheckoutFocus(deps: unknown[] = []) {
    useEffect(() => {
        const invalid = document.querySelector<HTMLElement>('main [aria-invalid="true"]');
        (invalid ?? document.querySelector<HTMLElement>('main h1[tabindex="-1"]'))?.focus();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
}

const STEP_HREFS = ['/checkout', '/checkout/payment', '/checkout/review'];

/**
 * Shipping, Payment, Review on one connected track. Finished steps are links back to
 * themselves (the server keeps what was entered); the confirmation page has no track.
 */
export function CheckoutSteps({ step }: { step: number }) {
    const { t } = useT();
    const steps = [t('checkout.step.shipping'), t('checkout.step.payment'), t('checkout.step.review')];
    return (
        <nav aria-label={t('checkout.progress')} className="hx-steps">
            <ol>
                {steps.map((label, index) => {
                    const number = index + 1;
                    const state = number < step ? 'done' : number === step ? 'current' : 'todo';
                    const marker = (
                        <span className="hx-steps__dot" aria-hidden="true">
                            {state === 'done' ? <Icon name="check" size={14} /> : number}
                        </span>
                    );
                    return (
                        <li key={label} className={`hx-steps__item is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
                            {state === 'done' ? (
                                <Link href={STEP_HREFS[index]} className="hx-steps__link">
                                    {marker}
                                    <span className="hx-steps__label">{label}</span>
                                    <span className="sr-only"> {t('checkout.step_completed')}</span>
                                </Link>
                            ) : (
                                <span className="hx-steps__link">
                                    {marker}
                                    <span className="hx-steps__label">{label}</span>
                                    {state === 'current' && <span className="sr-only"> {t('checkout.step_current')}</span>}
                                </span>
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}

export type SummaryProps = { cart: Cart; step: number; regionLabel: string; shippingFeeCentavos: number; totalCentavos: number };

/** Lines with a quantity badge on the photo, then subtotal, shipping and the total. */
function SummaryBody({ cart, step, regionLabel, shippingFeeCentavos, totalCentavos }: SummaryProps) {
    const { t } = useT();
    const shippingValue = shippingFeeCentavos === 0 ? t('cart.free') : step === 1 ? t('cart.from', { amount: money(shippingFeeCentavos) }) : money(shippingFeeCentavos);
    return (
        <div className="hx-summary">
            <ul className="hx-summary__lines">
                {cart.lines.map((line) => (
                    <li key={line.product_id} className="hx-line">
                        <span className="hx-line__thumb">
                            <img src={line.image_path} alt="" width="64" height="64" loading="lazy" decoding="async" />
                            <span className="hx-line__qty" aria-hidden="true">
                                {line.quantity}
                            </span>
                        </span>
                        <span className="hx-line__text">
                            <span className="hx-line__name">{line.name}</span>
                            <span className="hx-line__meta">{(line.materials.split(',')[0] ?? '').trim()}</span>
                            <span className="sr-only">{t('checkout.qty', { count: line.quantity })}</span>
                        </span>
                        <span className="hx-line__price">
                            <span className="sr-only">{t('cart.line_total')} </span>
                            {money(line.line_total_centavos)}
                        </span>
                    </li>
                ))}
            </ul>
            <dl className="hx-totals">
                <div>
                    <dt>{t('cart.subtotal')}</dt>
                    <dd>{money(cart.subtotal_centavos)}</dd>
                </div>
                <div>
                    <dt>
                        {t('cart.shipping')}
                        {step > 1 && regionLabel && <span className="hx-totals__note">{regionLabel}</span>}
                    </dt>
                    <dd>{shippingValue}</dd>
                </div>
                <div className="hx-totals__grand">
                    <dt>{step === 1 ? t('cart.estimated_total') : t('checkout.total')}</dt>
                    <dd>
                        <span className="hx-totals__currency">{t('checkout.currency')}</span>
                        {money(totalCentavos)}
                    </dd>
                </div>
            </dl>
        </div>
    );
}

/** Phones and tablets: a full-width band under the header that opens the summary in place. */
function MobileSummary(props: SummaryProps) {
    const { t } = useT();
    const [open, setOpen] = useState(false);
    return (
        <details className="hx-mobile-summary" data-checkout-summary onToggle={(event) => setOpen(event.currentTarget.open)}>
            <summary>
                <span className="hx-mobile-summary__label">
                    <Icon name="bag" size={20} />
                    {t(open ? 'checkout.hide_summary' : 'checkout.show_summary')}
                    <span className="hx-mobile-summary__chevron" data-checkout-chevron>
                        <Icon name="chevron-down" size={18} />
                    </span>
                </span>
                <span className="hx-mobile-summary__total">{money(props.totalCentavos)}</span>
            </summary>
            <div className="hx-mobile-summary__body">
                <SummaryBody {...props} />
            </div>
        </details>
    );
}

/**
 * Every checkout screen: the enclosed header, then the form column on white and the order
 * summary on a cream panel that runs to the edge of the screen (one surface, not two floating
 * cards). Below 896px the summary folds into a band under the header.
 */
export function CheckoutShell({ meta, step, summary, aside, children }: { meta: Meta; step?: number; summary?: SummaryProps; aside?: ReactNode; children: ReactNode }) {
    const { t } = useT();
    return (
        <StorefrontLayout meta={meta} checkout>
            <div className={`v3 hx${summary ? '' : ' hx--static-aside'}`}>
                {summary && <MobileSummary {...summary} />}
                <div className="hx__main">
                    <div className="hx__inner">
                        {step !== undefined && <CheckoutSteps step={step} />}
                        {children}
                    </div>
                </div>
                <aside className="hx__aside" aria-label={t('checkout.order_summary')}>
                    <div className="hx__aside-inner">
                        <h2 className={summary ? 'sr-only' : 'hx-aside-title'}>{t('checkout.order_summary')}</h2>
                        {summary ? <SummaryBody {...summary} /> : aside}
                    </div>
                </aside>
            </div>
        </StorefrontLayout>
    );
}

/** Page heading for a step; focus lands here when the step opens. */
export function CheckoutTitle({ id, children }: { id?: string; children: ReactNode }) {
    return (
        <h1 id={id} tabIndex={-1} className="hx-title">
            {children}
        </h1>
    );
}

/** The step's way back (left) and forward (right); stacked with the action on top on phones. */
export function CheckoutActions({ back, children }: { back?: { href: string; label: string }; children: ReactNode }) {
    return (
        <div className="hx-actions">
            {children}
            {back && (
                <Link href={back.href} className="hx-back">
                    <Icon name="chevron-left" size={18} />
                    <span>{back.label}</span>
                </Link>
            )}
        </div>
    );
}

export function ErrorBanner({ children, className = '' }: { children: ReactNode; className?: string }) {
    return (
        <div className={`flex gap-3 rounded-control border px-4 py-3 bg-error-bg text-error border-error/30 ${className}`} role="alert">
            <Icon name="alert" size={20} className="mt-0.5 flex-none" />
            <div className="min-w-0 flex-1">{children}</div>
        </div>
    );
}

export function FieldError({ id, text }: { id: string; text?: string }) {
    if (!text) {
        return null;
    }
    return (
        <p id={id} className="mt-1.5 flex items-start gap-1.5 text-[13px] font-medium text-error">
            <Icon name="alert" size={16} className="mt-0.5 flex-none" />
            {text}
        </p>
    );
}

/** Busy submit label: spinner + text while the step is being sent. */
export function Spinner() {
    return (
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="motion-safe:animate-spin">
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
            <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
    );
}

/** Copies text to the clipboard; shown only where the Clipboard API is available. */
export function CopyButton({ text, label, className }: { text: string; label: string; className: string }) {
    const { t } = useT();
    const [available, setAvailable] = useState(false);
    const [copied, setCopied] = useState(false);
    useEffect(() => setAvailable(Boolean(navigator.clipboard) && window.isSecureContext), []);
    if (!available) {
        return null;
    }
    return (
        <button
            type="button"
            className={className}
            aria-label={label}
            onClick={() =>
                navigator.clipboard.writeText(text).then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2000);
                })
            }
        >
            <span>{t(copied ? 'copied' : 'copy')}</span>
        </button>
    );
}
