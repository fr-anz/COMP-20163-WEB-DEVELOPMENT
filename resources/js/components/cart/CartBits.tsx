import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { useT } from '@/lib/i18n';

/** Stock corrections the cart made (sold out, clamped, unavailable). */
export function CartNotices({ notices, className = '' }: { notices: string[]; className?: string }) {
    if (notices.length === 0) {
        return null;
    }
    return (
        <ul className={`space-y-2 ${className}`} data-cart-notices>
            {notices.map((notice, index) => (
                <li key={index} className="flex items-start gap-2 rounded-control bg-warning-bg px-3 py-2 text-small font-medium text-warning">
                    <Icon name="alert" size={16} className="mt-0.5 flex-none" />
                    <span>{notice}</span>
                </li>
            ))}
        </ul>
    );
}

export function CartEmpty() {
    const { t } = useT();
    return (
        <div className="flex flex-col items-center px-6 py-10 text-center">
            <div className="relative mb-4 grid h-16 w-16 place-items-center rounded-panel bg-inset text-ink-2">
                <Icon name="bag" size={28} />
                <span className="absolute -right-1 -bottom-1 h-3 w-3 bg-yellow-400" aria-hidden="true" />
            </div>
            <p className="font-display text-h3 font-semibold">{t('cart.empty_title')}</p>
            <p className="mt-1 max-w-sm text-small text-ink-2">{t('cart.empty_body')}</p>
            <div className="mt-5">
                <Link prefetch href="/products" className="btn btn--primary btn--sm">
                    <span>{t('cart.explore')}</span>
                </Link>
            </div>
        </div>
    );
}
