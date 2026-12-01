import Icon from '@/components/Icon';
import { useT } from '@/lib/i18n';

/** Sold out · Only N left (at or below the low-stock threshold) · optionally In stock. */
export default function StockChip({ stock, threshold, showInStock = false }: { stock: number; threshold: number; showInStock?: boolean }) {
    const { t } = useT();
    if (stock === 0) {
        return (
            <span className="chip bg-error-bg text-error">
                <span className="h-2 w-2 rotate-45 border-[1.5px] border-current" aria-hidden="true" />
                {t('product.sold_out')}
            </span>
        );
    }
    if (stock <= threshold) {
        return (
            <span className="chip bg-warning-bg text-warning">
                <Icon name="alert" size={14} />
                {t('product.only_left', { count: stock })}
            </span>
        );
    }
    if (showInStock) {
        return (
            <span className="chip bg-success-bg text-success">
                <Icon name="check" size={14} />
                {t('product.in_stock')}
            </span>
        );
    }
    return null;
}
