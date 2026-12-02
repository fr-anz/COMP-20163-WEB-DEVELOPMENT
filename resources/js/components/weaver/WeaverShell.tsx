import type { ReactNode } from 'react';
import Icon from '@/components/Icon';
import { StockChip } from '@/components/admin/chips';
import StaffLayout, { type NavItem } from '@/layouts/StaffLayout';

export const WEAVER_NAV: NavItem[] = [
    { key: 'dashboard', href: '/weaver', label: 'Dashboard', icon: 'grid' },
    { key: 'products', href: '/weaver/products', label: 'My bags', icon: 'bag' },
    { key: 'stock', href: '/weaver/stock', label: 'Stock', icon: 'box' },
    { key: 'orders', href: '/weaver/orders', label: 'Orders', icon: 'orders' },
    { key: 'earnings', href: '/weaver/earnings', label: 'Earnings', icon: 'arrow-up' },
    { key: 'profile', href: '/weaver/profile', label: 'Profile', icon: 'thread' },
];

/** The staff shell with the weaver navigation, tag and sign-out. */
export default function WeaverShell({ title, activeNav, dialog, children }: { title: string; activeNav: string; dialog?: ReactNode; children: ReactNode }) {
    return (
        <StaffLayout title={title} activeNav={activeNav} dialog={dialog} nav={WEAVER_NAV} tag="Weaver" logoutAction="/weaver/logout" shellTitle="weaver">
            {children}
        </StaffLayout>
    );
}

const LISTING: Record<string, [string, 'history' | 'check' | 'box' | 'lock', string]> = {
    pending_review: ['bg-warning-bg text-warning', 'history', 'Pending review'],
    active: ['bg-success-bg text-success', 'check', 'Active'],
    archived: ['bg-inset text-ink-2', 'box', 'Archived'],
    deactivated: ['bg-error-bg text-error', 'lock', 'Deactivated'],
};

export function ListingChip({ status }: { status: string }) {
    const [style, icon, text] = LISTING[status] ?? ['bg-inset text-ink-2', 'info', status];
    return (
        <span className={`chip ${style}`}>
            <Icon name={icon as 'info'} size={14} />
            {text}
        </span>
    );
}

export function BucketChip({ bucket }: { bucket: string }) {
    return bucket === 'earned' ? (
        <span className="chip bg-success-bg text-success">
            <Icon name="check" size={14} />
            Earned
        </span>
    ) : (
        <span className="chip bg-inset text-ink-2">
            <Icon name="history" size={14} />
            Pending
        </span>
    );
}

/** "Marked sold out" when the weaver switched the bag off, else the stock chip. */
export function WeaverStockChip({ product }: { product: { is_available: boolean | number; stock: number; low_stock_threshold: number } }) {
    if (!product.is_available) {
        return (
            <span className="chip bg-error-bg text-error">
                <span className="h-2 w-2 rotate-45 border-[1.5px] border-current" aria-hidden="true" />
                Marked sold out
            </span>
        );
    }
    return <StockChip product={{ stock: product.stock, low_stock_threshold: product.low_stock_threshold }} />;
}
