import { Link } from '@inertiajs/react';
import { useEffect, useState, type ReactNode } from 'react';
import Icon from '@/components/Icon';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Cart } from '@/types';

/** Moves focus to the first invalid field, else to the page heading. */
export function useCheckoutFocus(deps: unknown[] = []) {
    useEffect(() => {
        const invalid = document.querySelector<HTMLElement>('main [aria-invalid="true"]');
        (invalid ?? document.querySelector<HTMLElement>('main h1[tabindex="-1"]'))?.focus();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
}

/** "Step N of 4" with a bar below 768px; a four-step list from 768px. */
export function CheckoutStepper({ step }: { step: number }) {
    const { t } = useT();
    const steps = [t('checkout.step.shipping'), t('checkout.step.payment'), t('checkout.step.review'), t('checkout.step.confirmation')];
    return (
        <>
            <div className="mt-4 @3xl:hidden">
                <div aria-label={t('checkout.progress')}>
                    <p className="text-small font-semibold">
                        {t('checkout.step_of', { step, total: 4 })} · <span className="font-normal text-ink-2">{steps[step - 1]}</span>
                    </p>
                    <div className="mt-2 grid grid-cols-4 gap-1" aria-hidden="true">
                        {[1, 2, 3, 4].map((i) => (
                            <span key={i} className={`h-1.5 rounded-sm ${i <= step ? 'bg-action' : 'bg-line'}`} />
                        ))}
                    </div>
                </div>
            </div>
            <div className="mt-4 hidden @3xl:block">
                <ol aria-label={t('checkout.progress')} className="flex items-center gap-2">
                    {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex flex-1 items-center gap-2 last:flex-none" aria-current={i === step ? 'step' : undefined}>
                            {i < step ? (
                                <>
                                    <span className="grid h-7 w-7 flex-none place-items-center rounded-sm text-[13px] font-bold bg-ink text-inverse">
                                        <Icon name="check" size={16} />
                                        <span className="sr-only"> {t('checkout.step_completed')}</span>
                                    </span>
                                    <span className="text-small whitespace-nowrap text-ink-2">{steps[i - 1]}</span>
                                </>
                            ) : i === step ? (
                                <>
                                    <span className="grid h-7 w-7 flex-none place-items-center rounded-sm text-[13px] font-bold bg-action text-on-action">
                                        {i}
                                        <span className="sr-only"> {t('checkout.step_current')}</span>
                                    </span>
                                    <span className="text-small whitespace-nowrap font-semibold text-ink">{steps[i - 1]}</span>
                                </>
                            ) : (
                                <>
                                    <span className="grid h-7 w-7 flex-none place-items-center rounded-sm text-[13px] font-bold border-[1.5px] border-line-strong text-ink-2">{i}</span>
                                    <span className="text-small whitespace-nowrap text-ink-2">{steps[i - 1]}</span>
                                </>
                            )}
                            {i < 4 && <span className={`h-px min-w-4 flex-1 ${i < step ? 'bg-ink' : 'bg-line-strong/50'}`} aria-hidden="true" />}
                        </li>
                    ))}
                </ol>
            </div>
        </>
    );
}

type SummaryProps = { cart: Cart; step: number; regionLabel: string; shippingFeeCentavos: number; totalCentavos: number };

function SummaryBody({ cart, step, regionLabel, shippingFeeCentavos, totalCentavos }: SummaryProps) {
    const { t, tn } = useT();
    return (
        <>
            <ul className="divide-y divide-line">
                {cart.lines.map((line) => (
                    <li key={line.product_id} className="flex items-center gap-3 py-3">
                        <div className="relative h-16 w-[52px] flex-none overflow-hidden rounded-sm border border-line">
                            <img src={line.image_path} alt="" width="52" height="64" loading="lazy" className="block h-full w-full object-contain" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-small font-semibold">{line.name}</p>
                            <p className="text-caption text-ink-2">
                                {(line.materials.split(',')[0] ?? '').trim()} · {t('checkout.qty', { count: line.quantity })}
                            </p>
                        </div>
                        <p className="text-small font-semibold tabular-nums">
                            <span className="sr-only">{t('cart.line_total')} </span>
                            {money(line.line_total_centavos)}
                        </p>
                    </li>
                ))}
            </ul>
            <div className="mt-3 border-t border-line pt-4">
                <dl className="space-y-2 text-[15px]">
                    <div className="flex justify-between">
                        <dt className="text-ink-2">{t('cart.subtotal', { items: tn('shell.items', cart.count) })}</dt>
                        <dd className="font-medium tabular-nums">{money(cart.subtotal_centavos)}</dd>
                    </div>
                    <div className="flex justify-between">
                        {step === 1 ? (
                            <>
                                <dt className="text-ink-2">{t('cart.shipping')}</dt>
                                <dd className="font-medium tabular-nums">{shippingFeeCentavos === 0 ? t('cart.free') : t('cart.from', { amount: money(shippingFeeCentavos) })}</dd>
                            </>
                        ) : (
                            <>
                                <dt className="text-ink-2">
                                    {t('cart.shipping')}
                                    {regionLabel && ` · ${regionLabel}`}
                                </dt>
                                <dd className="font-medium tabular-nums">{shippingFeeCentavos === 0 ? t('cart.free') : money(shippingFeeCentavos)}</dd>
                            </>
                        )}
                    </div>
                    <div className="flex justify-between border-t border-line pt-3 text-body">
                        <dt className="font-semibold">{step === 1 ? t('cart.estimated_total') : t('checkout.total')}</dt>
                        <dd className="text-h3 font-semibold tabular-nums">{money(totalCentavos)}</dd>
                    </div>
                </dl>
            </div>
        </>
    );
}

/** Collapsible summary below 896px (native <details>, reachable without the aside). */
export function SummaryDisclosure(props: SummaryProps) {
    const { t } = useT();
    return (
        <details className="mt-5 rounded-panel border border-line bg-surface @4xl:hidden" data-checkout-summary>
            <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-4 text-left">
                <span className="flex items-center gap-2 font-semibold">
                    <Icon name="bag" size={20} />
                    {t('checkout.show_summary')}
                    <span className="inline-flex transition-transform duration-[var(--duration-standard)]" data-checkout-chevron>
                        <Icon name="chevron-down" size={18} />
                    </span>
                </span>
                <span className="font-semibold tabular-nums">{money(props.totalCentavos)}</span>
            </summary>
            <div id="m-summary" className="border-t border-line px-4 py-4">
                <SummaryBody {...props} />
            </div>
        </details>
    );
}

/** Sticky order summary from 896px. */
export function SummaryAside(props: SummaryProps) {
    const { t } = useT();
    return (
        <aside aria-label={t('checkout.order_summary')} className="hidden h-fit rounded-panel border border-line bg-surface p-5 @4xl:sticky @4xl:top-24 @4xl:block">
            <h2 className="text-h3 font-semibold">{t('checkout.order_summary')}</h2>
            <div>
                <SummaryBody {...props} />
            </div>
        </aside>
    );
}

/** Page title (Figma HABI v3), then the back link + "Secure checkout" row above every step. */
export function CheckoutTopBar({ href, label }: { href: string; label: string }) {
    const { t } = useT();
    return (
        <>
        <p className="v3-checkout__title v3-gradient-text--diagonal" aria-hidden="true">
            {t('checkout.title')}
        </p>
        <div className="flex items-center justify-between gap-4">
            <Link href={href} className="btn btn--tertiary btn--sm">
                <Icon name="arrow-left" size={18} />
                <span>{label}</span>
            </Link>
            <span className="flex items-center gap-1.5 text-caption text-ink-2">
                <Icon name="lock" size={16} /> {t('checkout.secure')}
            </span>
        </div>
        </>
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
