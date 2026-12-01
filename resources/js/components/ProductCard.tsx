import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import StockChip from '@/components/StockChip';
import { addToBag } from '@/lib/cart';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { ProductSummary } from '@/types';

/**
 * Catalog card, as the reference: a single stretched link on the title, the
 * add-to-bag control above it (relative z-10), price and stock chip. Cards
 * above the fold load their image eagerly (N1).
 */
export default function ProductCard({ product, eager = false }: { product: ProductSummary; eager?: boolean }) {
    const { t } = useT();
    return (
        <li className="anim-fade">
            <article className="group relative flex flex-col">
                <div className="relative aspect-[4/5] overflow-hidden rounded-panel border border-line bg-[#F3EEE4]">
                    <img
                        src={product.image_path}
                        alt={product.name}
                        className="block h-full w-full"
                        width="480"
                        height="600"
                        {...(eager ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
                        decoding="async"
                    />
                </div>
                <div className="mt-3 flex flex-1 flex-col">
                    <h3 className="mt-1 text-body leading-snug font-semibold">
                        <Link
                            href={`/product/${product.slug}`}
                            className="text-left decoration-action decoration-2 underline-offset-4 group-hover:underline after:absolute after:inset-0 after:rounded-panel focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-focus"
                        >
                            {product.name}
                        </Link>
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-body font-semibold tabular-nums">
                            <span className="sr-only">{t('product.price_label')} </span>
                            {money(product.price_centavos)}
                        </span>
                        <StockChip stock={product.stock} threshold={product.low_stock_threshold} />
                    </div>
                    <div className="relative z-10 mt-3">
                        {product.stock > 0 ? (
                            <button type="button" className="btn btn--secondary btn--sm w-full" onClick={() => addToBag(product.id, 1)}>
                                <Icon name="bag" size={18} />
                                <span>{t('product.add_to_bag')}</span>
                            </button>
                        ) : (
                            <button type="button" className="btn btn--secondary btn--sm w-full" disabled>
                                <span>{t('product.sold_out')}</span>
                                <span className="sr-only"> — {t('product.sold_out_hint')}</span>
                            </button>
                        )}
                    </div>
                </div>
            </article>
        </li>
    );
}
