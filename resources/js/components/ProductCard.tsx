import { Link } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import StockChip from '@/components/StockChip';
import { addToBag, useCartBusy } from '@/lib/cart';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { ProductSummary } from '@/types';

/**
 * Catalog card (Figma HABI v3 Collections): the bag photo over a faded loom
 * photo in a gold frame, gradient name (a stretched link), price, stock chip
 * and the add-to-bag control above the link (relative z-10). Cards above the
 * fold load their image eagerly (N1).
 */
export default function ProductCard({ product, eager = false, index = 0 }: { product: ProductSummary; eager?: boolean; index?: number }) {
    const { t } = useT();
    const busy = useCartBusy();
    const [adding, setAdding] = useState(false);
    useEffect(() => {
        if (!busy) {
            setAdding(false);
        }
    }, [busy]);
    return (
        <li>
            <article className="v3-card group">
                <div className="v3-card__frame">
                    <img className="v3-card__backdrop" src={`/assets/img/v3/card-backdrop-${(index % 4) + 1}.webp`} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                    <img
                        src={product.image_path}
                        alt={product.name}
                        className="v3-card__photo"
                        width="480"
                        height="600"
                        {...(eager ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
                        decoding="async"
                    />
                </div>
                <h3 className="v3-card__name">
                    <Link prefetch href={`/product/${product.slug}`} className="v3-gradient-text v3-card__link">
                        {product.name}
                    </Link>
                </h3>
                <div className="v3-card__meta">
                    <span className="v3-card__price">
                        <span className="sr-only">{t('product.price_label')} </span>
                        {money(product.price_centavos)}
                    </span>
                    <StockChip stock={product.stock} threshold={product.low_stock_threshold} />
                </div>
                <div className="relative z-10 mt-auto pt-3">
                    {product.stock > 0 ? (
                        <button
                            type="button"
                            className="btn btn--secondary v3-card__add w-full"
                            aria-busy={adding || undefined}
                            aria-disabled={busy || undefined}
                            onClick={() => {
                                if (busy) {
                                    return;
                                }
                                setAdding(true);
                                addToBag(product.id, 1);
                            }}
                        >
                            <Icon name="bag" size={18} />
                            <span>{t('product.add_to_bag')}</span>
                        </button>
                    ) : (
                        <button type="button" className="btn btn--secondary v3-card__add w-full" disabled>
                            <span>{t('product.sold_out')}</span>
                            <span className="sr-only"> — {t('product.sold_out_hint')}</span>
                        </button>
                    )}
                </div>
            </article>
        </li>
    );
}
