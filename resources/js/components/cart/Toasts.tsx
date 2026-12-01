import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import type { LocalToast } from '@/lib/cart';
import { useT } from '@/lib/i18n';
import type { SharedProps } from '@/types';

type ToastItem = { id: string; title: string; body?: string; error: boolean };

/**
 * Cart confirmations (polite live region). Successes vanish after six
 * seconds; errors and "could not confirm" notices stay. At most three show.
 */
export default function Toasts() {
    const { t } = useT();
    const { toast } = usePage<SharedProps>().props;
    const [items, setItems] = useState<ToastItem[]>([]);

    const push = (item: ToastItem) => {
        setItems((current) => [...current, item].slice(-3));
        if (!item.error) {
            window.setTimeout(() => setItems((current) => current.filter((other) => other.id !== item.id)), 6000);
        }
    };

    useEffect(() => {
        if (!toast) {
            return;
        }
        push(toast.error ? { id: toast.id, title: t('js.cart.not_updated_title'), body: toast.text, error: true } : { id: toast.id, title: toast.text, error: false });
        // A new toast id means a new server confirmation.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [toast?.id]);

    useEffect(() => {
        const onLocal = (event: Event) => {
            const { key } = (event as CustomEvent<LocalToast>).detail;
            push({
                id: `${key}-${Date.now()}`,
                title: t('js.cart.unconfirmed_title'),
                body: t(key === 'unconfirmed' ? 'js.cart.unconfirmed_refreshed' : 'js.cart.unconfirmed_offline'),
                error: true,
            });
        };
        window.addEventListener('habi:toast', onLocal);
        return () => window.removeEventListener('habi:toast', onLocal);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className="toast-region" data-cart-toasts aria-live="polite">
            {items.map((item) => (
                <div key={item.id} className="anim-fade-up flex items-start gap-3 rounded-control bg-brown-900 py-3 pr-1.5 pl-4 text-cream-50 shadow-popover">
                    <Icon name={item.error ? 'alert' : 'check'} size={20} className="mt-0.5 flex-none text-yellow-400" />
                    <div className="flex-1 py-0.5">
                        <p className="text-[15px] font-semibold">{item.title}</p>
                        {item.body && <p className="text-small text-cream-50/80">{item.body}</p>}
                    </div>
                </div>
            ))}
        </div>
    );
}
