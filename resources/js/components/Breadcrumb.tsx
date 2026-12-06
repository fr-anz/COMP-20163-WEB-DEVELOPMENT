import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { useT } from '@/lib/i18n';

/** Breadcrumb trail; the last item is the current page. */
export default function Breadcrumb({ items, current }: { items: { href: string; label: string }[]; current: string }) {
    const { t } = useT();
    return (
        <nav aria-label={t('shell.breadcrumb')}>
            <ol className="flex flex-wrap items-center gap-1 text-small text-ink-2">
                {items.map((item) => (
                    <li key={item.href} className="flex items-center gap-1">
                        <Link prefetch className="link touch-target inline-flex items-center justify-center py-2" href={item.href}>
                            {item.label}
                        </Link>
                        <Icon name="chevron-right" size={16} />
                    </li>
                ))}
                <li className="flex items-center gap-1">
                    <span className="font-medium text-ink" aria-current="page">
                        {current}
                    </span>
                </li>
            </ol>
        </nav>
    );
}
