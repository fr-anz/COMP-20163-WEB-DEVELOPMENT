import { Link } from '@inertiajs/react';
import { forwardRef } from 'react';
import Icon from '@/components/Icon';
import { CartEmpty, CartNotices } from '@/components/cart/CartBits';
import CartLineItem from '@/components/cart/CartLineItem';
import { FREE_ABOVE, LOWEST_RATE } from '@/lib/cart';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Cart } from '@/types';

/**
 * Cart drawer: a native <dialog> (right panel) showing the bag shared with
 * every page, so it is always current. Opened by the header bag control.
 */
const CartDrawer = forwardRef<HTMLDialogElement, { cart: Cart; onClose: () => void }>(function CartDrawer({ cart, onClose }, ref) {
    const { t, tn } = useT();
    const free = cart.subtotal_centavos > FREE_ABOVE;
    const shipping = free ? 0 : LOWEST_RATE;

    return (
        <dialog
            ref={ref}
            id="cart-drawer"
            className="anim-slide-in v3 v3-drawer shadow-overlay"
            aria-labelledby="cart-drawer-title"
            onClick={(event) => {
                if (event.target === event.currentTarget || (event.target as HTMLElement).closest('a[href]')) {
                    onClose();
                }
            }}
        >
            <div className="flex items-center justify-between border-b border-line py-3 pr-3 pl-5">
                <h2 id="cart-drawer-title" tabIndex={-1} className="text-h3 font-semibold">
                    {t('shell.your_bag')} <span className="font-normal text-ink-2">({cart.count})</span>
                </h2>
                <button type="button" aria-label={t('shell.close')} title={t('shell.close')} data-cart-close className="icon-btn relative" onClick={onClose}>
                    <Icon name="close" />
                </button>
            </div>
            <div className="flex-1 overflow-auto overscroll-contain" data-cart-scroll>
                <div className="px-5">
                    <div className="pt-4" aria-hidden="true" />
                    <CartNotices notices={cart.notices} />
                    {cart.lines.length > 0 ? (
                        <ul className="divide-y divide-line" data-cart-lines>
                            {cart.lines.map((line) => (
                                <CartLineItem key={line.product_id} line={line} mode="drawer" />
                            ))}
                        </ul>
                    ) : (
                        <CartEmpty />
                    )}
                </div>
            </div>
            <div className="border-t border-line bg-page p-5" data-cart-summary>
                <dl className="space-y-2 text-[15px]">
                    <div className="flex justify-between">
                        <dt className="text-ink-2">{t('cart.subtotal', { items: tn('shell.items', cart.count) })}</dt>
                        <dd className="font-medium tabular-nums">{money(cart.subtotal_centavos)}</dd>
                    </div>
                    <div className="flex justify-between">
                        <dt className="text-ink-2">{t('cart.shipping')}</dt>
                        <dd className="font-medium tabular-nums">{free ? t('cart.free') : t('cart.from', { amount: money(LOWEST_RATE) })}</dd>
                    </div>
                    <div className="flex justify-between border-t border-line pt-3 text-body">
                        <dt className="font-semibold">{t('cart.estimated_total')}</dt>
                        <dd className="text-h3 font-semibold tabular-nums">{money(cart.subtotal_centavos + shipping)}</dd>
                    </div>
                </dl>
                <div className="mt-4 grid gap-2">
                    <Link href="/checkout" className="btn btn--primary btn--lg w-full">
                        <span>{t('cart.checkout')}</span>
                        <Icon name="arrow-right" size={20} />
                    </Link>
                    <Link href="/cart" className="btn btn--secondary w-full">
                        <span>{t('cart.view_full_bag')}</span>
                    </Link>
                </div>
            </div>
        </dialog>
    );
});

export default CartDrawer;
