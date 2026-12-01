import { Link } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { removeLine, updateLine, useCartBusy } from '@/lib/cart';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { CartLine } from '@/types';

/** One bag in the cart: image, name, line total, stock warning, quantity stepper and Remove. */
export default function CartLineItem({ line, mode }: { line: CartLine; mode: 'drawer' | 'page' }) {
    const { t } = useT();
    const busy = useCartBusy();
    const [draft, setDraft] = useState(String(line.quantity));
    useEffect(() => setDraft(String(line.quantity)), [line.quantity]);

    const id = `${mode}-qty-${line.product_id}`;
    const material = (line.materials.split(',')[0] ?? '').trim();
    const step = (delta: number) => {
        const next = Math.min(line.stock, Math.max(1, line.quantity + delta));
        if (next !== line.quantity) {
            updateLine(line.product_id, next);
        }
    };
    const commit = () => {
        const value = parseInt(draft, 10);
        const next = Math.min(line.stock, Math.max(1, Number.isNaN(value) ? 1 : value));
        setDraft(String(next));
        if (next !== line.quantity) {
            updateLine(line.product_id, next);
        }
    };

    return (
        <li className="flex gap-4 py-4" data-cart-line data-product-id={line.product_id}>
            <Link
                href={`/product/${line.slug}`}
                className={`${mode === 'drawer' ? 'w-20' : 'w-24'} aspect-[4/5] flex-none overflow-hidden rounded-control border border-line`}
                tabIndex={-1}
                aria-hidden="true"
            >
                <img src={line.image_path} alt="" width="96" height="120" loading="lazy" className="block h-full w-full object-contain" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="leading-snug font-semibold">
                            <Link href={`/product/${line.slug}`} className="touch-link decoration-action decoration-2 underline-offset-4 hover:underline">
                                {line.name}
                            </Link>
                        </p>
                        <p className="text-small text-ink-2">{material}</p>
                    </div>
                    <p className="font-semibold tabular-nums">
                        <span className="sr-only">{t('cart.line_total')} </span>
                        {money(line.line_total_centavos)}
                    </p>
                </div>
                {line.quantity > 1 && <p className="text-caption text-ink-2">{t('cart.each', { price: money(line.price_centavos) })}</p>}
                {line.stock <= 3 && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-warning">
                        <Icon name="alert" size={16} />
                        {t('cart.only_available', { count: line.stock })}
                    </p>
                )}
                <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                    <div>
                        <label className="sr-only" htmlFor={id}>
                            {t('cart.quantity_for', { name: line.name })}
                        </label>
                        <div className="touch-stepper inline-flex h-10 items-stretch rounded-control border-[1.5px] border-line-strong bg-raised">
                            <button
                                type="button"
                                className="relative grid w-10 place-items-center rounded-l-[4px] hover:bg-inset disabled:cursor-not-allowed disabled:text-ink-2/50"
                                aria-label={t('cart.decrease_for', { name: line.name })}
                                disabled={busy || line.quantity <= 1}
                                onClick={() => step(-1)}
                            >
                                <Icon name="minus" size={18} />
                            </button>
                            <input
                                id={id}
                                name="quantity"
                                inputMode="numeric"
                                value={draft}
                                disabled={busy}
                                onChange={(event) => setDraft(event.target.value)}
                                onBlur={commit}
                                onKeyDown={(event) => event.key === 'Enter' && commit()}
                                className="w-10 border-x border-line bg-transparent text-center font-semibold tabular-nums focus:outline-none focus-visible:bg-info-bg"
                                aria-describedby={`${id}-max`}
                            />
                            <button
                                type="button"
                                className="relative grid w-10 place-items-center rounded-r-[4px] hover:bg-inset disabled:cursor-not-allowed disabled:text-ink-2/50"
                                aria-label={t('cart.increase_for', { name: line.name })}
                                disabled={busy || line.quantity >= line.stock}
                                onClick={() => step(1)}
                            >
                                <Icon name="plus" size={18} />
                            </button>
                        </div>
                        <span id={`${id}-max`} className="sr-only">
                            {t('product.up_to', { count: line.stock })}
                        </span>
                    </div>
                    <button
                        type="button"
                        className="btn btn--tertiary btn--sm"
                        aria-label={t('cart.remove_from_bag', { name: line.name })}
                        disabled={busy}
                        onClick={() => removeLine(line.product_id)}
                    >
                        <Icon name="trash" size={18} />
                        <span>{t('cart.remove')}</span>
                    </button>
                </div>
            </div>
        </li>
    );
}
