import Icon, { type IconName } from '@/components/Icon';
import { useT } from '@/lib/i18n';

const METHODS = ['cod', 'transfer', 'card'];
const PAYMENT = ['unpaid', 'for_verification', 'paid', 'rejected'];
export const STATUSES = ['pending', 'confirmed', 'packed', 'shipped', 'delivered', 'rejected', 'cancelled'];

const PAYMENT_STYLE: Record<string, [string, IconName]> = {
    unpaid: ['bg-inset text-ink-2', 'info'],
    for_verification: ['bg-warning-bg text-warning', 'history'],
    paid: ['bg-success-bg text-success', 'check'],
    rejected: ['bg-error-bg text-error', 'close'],
};
const STATUS_STYLE: Record<string, [string, IconName]> = {
    pending: ['bg-inset text-ink-2', 'info'],
    confirmed: ['bg-info-bg text-info', 'lock'],
    packed: ['bg-warning-bg text-warning', 'box'],
    shipped: ['bg-inset text-ink', 'truck'],
    delivered: ['bg-success-bg text-success', 'check'],
    rejected: ['bg-error-bg text-error', 'close'],
    cancelled: ['bg-error-bg text-error', 'close'],
};

/** Order and payment labels in the active language; unknown values show as stored. */
export function useOrderLabels() {
    const { t } = useT();
    return {
        method: (method: string) => (METHODS.includes(method) ? t(`method.${method}`) : method),
        payment: (status: string) => (PAYMENT.includes(status) ? t(`payment_status.${status}`) : status),
        status: (status: string) => (STATUSES.includes(status) ? t(`status.${status}`) : status),
    };
}

export function PaymentChip({ status }: { status: string }) {
    const labels = useOrderLabels();
    const [style, icon] = PAYMENT_STYLE[status] ?? ['bg-inset text-ink-2', 'info'];
    return (
        <span className={`chip ${style}`}>
            <Icon name={icon} size={14} />
            {labels.payment(status)}
        </span>
    );
}

export function StatusChip({ status }: { status: string }) {
    const labels = useOrderLabels();
    const [style, icon] = STATUS_STYLE[status] ?? ['bg-inset text-ink-2', 'info'];
    return (
        <span className={`chip ${style}`}>
            <Icon name={icon} size={14} />
            {labels.status(status)}
        </span>
    );
}
