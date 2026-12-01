import Icon, { type IconName } from '@/components/Icon';

const STATUS: Record<string, [string, IconName, string]> = {
    pending: ['bg-inset text-ink-2', 'info', 'Pending'],
    confirmed: ['bg-info-bg text-info', 'lock', 'Confirmed'],
    packed: ['bg-warning-bg text-warning', 'box', 'Packed'],
    shipped: ['bg-inset text-ink', 'truck', 'Shipped'],
    delivered: ['bg-success-bg text-success', 'check', 'Delivered'],
    rejected: ['bg-error-bg text-error', 'close', 'Rejected'],
    cancelled: ['bg-error-bg text-error', 'close', 'Cancelled'],
};
const PAYMENT: Record<string, [string, IconName, string]> = {
    unpaid: ['bg-inset text-ink-2', 'info', 'Unpaid'],
    for_verification: ['bg-warning-bg text-warning', 'history', 'For verification'],
    paid: ['bg-success-bg text-success', 'check', 'Paid'],
    rejected: ['bg-error-bg text-error', 'close', 'Rejected'],
};
const METHOD: Record<string, string> = { cod: 'Cash on delivery', transfer: 'Transfer', card: 'Card' };

const fallback = (value: string) => {
    const text = value.replace(/_/g, ' ');
    return text.charAt(0).toUpperCase() + text.slice(1);
};

export const statusLabel = (status: string) => STATUS[status]?.[2] ?? fallback(status);
export const paymentLabel = (status: string) => PAYMENT[status]?.[2] ?? fallback(status);
export const methodLabel = (method: string) => METHOD[method] ?? method;

function Chip({ style, icon, text }: { style: string; icon: IconName; text: string }) {
    return (
        <span className={`chip ${style}`}>
            <Icon name={icon} size={14} />
            {text}
        </span>
    );
}

export function StatusChip({ status }: { status: string }) {
    const [style, icon] = STATUS[status] ?? ['bg-inset text-ink-2', 'info'];
    return <Chip style={style} icon={icon} text={statusLabel(status)} />;
}

export function PaymentChip({ status }: { status: string }) {
    const [style, icon] = PAYMENT[status] ?? ['bg-inset text-ink-2', 'info'];
    return <Chip style={style} icon={icon} text={paymentLabel(status)} />;
}

type StockLike = { stock: number; low_stock_threshold: number; is_active?: boolean | number; listing_status?: string };

export function StockChip({ product }: { product: StockLike }) {
    if (product.is_active !== undefined && !product.is_active) {
        return <Chip style="bg-inset text-ink-2" icon="history" text="Archived" />;
    }
    if (product.stock === 0) {
        return (
            <span className="chip bg-error-bg text-error">
                <span className="h-2 w-2 rotate-45 border-[1.5px] border-current" aria-hidden="true" />
                Sold out
            </span>
        );
    }
    if (product.stock <= product.low_stock_threshold) {
        return <Chip style="bg-warning-bg text-warning" icon="alert" text={`${product.stock} left`} />;
    }
    return <Chip style="bg-success-bg text-success" icon="check" text="In stock" />;
}

export function ListingChip({ product }: { product: StockLike }) {
    const listing = product.listing_status ?? 'active';
    if (listing === 'pending_review') {
        return <Chip style="bg-warning-bg text-warning" icon="history" text="Pending review" />;
    }
    if (listing === 'deactivated') {
        return <Chip style="bg-error-bg text-error" icon="lock" text="Deactivated" />;
    }
    return <StockChip product={product} />;
}

export function ActiveChip({ active, inactiveLabel = 'Deactivated' }: { active: boolean | number; inactiveLabel?: string }) {
    return active ? <Chip style="bg-success-bg text-success" icon="check" text="Active" /> : <Chip style="bg-inset text-ink-2" icon="close" text={inactiveLabel} />;
}
