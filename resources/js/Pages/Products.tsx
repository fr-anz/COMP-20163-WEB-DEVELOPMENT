import { Link, router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import Icon from '@/components/Icon';
import ProductCard from '@/components/ProductCard';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { useT } from '@/lib/i18n';
import type { Meta, ProductSummary } from '@/types';

type Filters = { q: string; category: string; fiber: string; region: string; sort: string; hide_sold_out: boolean };

type Props = {
    meta: Meta;
    products: ProductSummary[];
    total: number;
    page: number;
    pages: number;
    filters: Filters;
    categories: { value: string; label: string }[];
    fibers: string[];
    regions: string[];
};

/** Query string for a filter state and page, leaving out defaults (as the Slim app did). */
function query(filters: Filters, page = 1): Record<string, string> {
    const params: Record<string, string> = {};
    if (filters.q !== '') params.q = filters.q;
    if (filters.category !== '') params.category = filters.category;
    if (filters.fiber !== '') params.fiber = filters.fiber;
    if (filters.region !== '') params.region = filters.region;
    if (filters.sort !== 'featured' && filters.sort !== '') params.sort = filters.sort;
    if (filters.hide_sold_out) params.hide_sold_out = '1';
    if (page !== 1) params.page = String(page);
    return params;
}

function pageUrl(filters: Filters, page: number): string {
    const params = new URLSearchParams(query(filters, page)).toString();
    return '/products' + (params === '' ? '' : `?${params}`);
}

/** Collection (R2): search, category, fiber, region, sort, hide sold out; pages of results. */
export default function Products({ meta, products, total, page, pages, filters, categories, fibers, regions }: Props) {
    const { t, tn } = useT();
    const [form, setForm] = useState<Filters>(filters);

    const apply = (next: Filters) => {
        setForm(next);
        router.get('/products', query(next), { preserveScroll: true, preserveState: true, replace: true });
    };
    const change = (field: keyof Filters, value: string | boolean) => apply({ ...form, [field]: value });
    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        apply(form);
    };

    const hasFilters =
        filters.q !== '' || filters.category !== '' || filters.fiber !== '' || filters.region !== '' || filters.sort !== 'featured' || filters.hide_sold_out;

    return (
        <StorefrontLayout meta={meta} activeNav="collection">
            <div className="mx-auto max-w-[1280px] px-4 py-8 @3xl:px-8 @3xl:py-12">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
                    <div>
                        <h1 className="font-display text-[30px] font-bold @3xl:text-h1">{t('catalog.title')}</h1>
                    </div>
                </div>

                <form role="search" method="get" action="/products" onSubmit={onSubmit} className="mt-6">
                    <div className="grid gap-4 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] @5xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] @3xl:items-end">
                        <div>
                            <label htmlFor="collection-search" className="field-label">
                                {t('catalog.search')}
                            </label>
                            <div className="relative">
                                <Icon name="search" size={20} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-2" />
                                <input
                                    placeholder={t('catalog.search_placeholder')}
                                    id="collection-search"
                                    className="input pl-10"
                                    type="search"
                                    name="q"
                                    value={form.q}
                                    onChange={(event) => setForm({ ...form, q: event.target.value })}
                                    onBlur={() => form.q !== filters.q && apply(form)}
                                />
                            </div>
                        </div>
                        <div>
                            <label htmlFor="filter-category" className="field-label">
                                {t('catalog.category')}
                            </label>
                            <select id="filter-category" className="input" name="category" value={form.category} onChange={(event) => change('category', event.target.value)}>
                                <option value="">{t('catalog.all_categories')}</option>
                                {categories.map((category) => (
                                    <option key={category.value} value={category.value}>
                                        {category.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="filter-fiber" className="field-label">
                                {t('catalog.material')}
                            </label>
                            <select id="filter-fiber" className="input" name="fiber" value={form.fiber} onChange={(event) => change('fiber', event.target.value)}>
                                <option value="">{t('catalog.all_materials')}</option>
                                {fibers.map((key) => (
                                    <option key={key} value={key}>
                                        {t(`fiber.${key}`)}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="filter-region" className="field-label">
                                {t('catalog.region')}
                            </label>
                            <select id="filter-region" className="input" name="region" value={form.region} onChange={(event) => change('region', event.target.value)}>
                                <option value="">{t('catalog.all_regions')}</option>
                                {regions.map((name) => (
                                    <option key={name} value={name}>
                                        {name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="filter-sort" className="field-label">
                                {t('catalog.sort')}
                            </label>
                            <select id="filter-sort" className="input" name="sort" value={form.sort || 'featured'} onChange={(event) => change('sort', event.target.value)}>
                                <option value="featured">{t('catalog.sort_featured')}</option>
                                <option value="newest">{t('catalog.sort_newest')}</option>
                                <option value="price_asc">{t('catalog.sort_price_asc')}</option>
                                <option value="price_desc">{t('catalog.sort_price_desc')}</option>
                            </select>
                        </div>
                        <button type="submit" className="btn btn--secondary" style={{ display: 'none' }}>
                            {t('catalog.apply')}
                        </button>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-small text-ink-2" role="status" aria-live="polite">
                            {tn('catalog.count', total)}
                        </p>
                        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-small font-medium">
                            <input className="check" type="checkbox" name="hide_sold_out" value="1" checked={form.hide_sold_out} onChange={(event) => change('hide_sold_out', event.target.checked)} />
                            {t('catalog.hide_sold_out')}
                        </label>
                    </div>
                </form>

                {products.length > 0 ? (
                    <div className="mt-4">
                        <h2 className="sr-only">{t('catalog.bags_heading')}</h2>
                        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 @3xl:grid-cols-3 @5xl:grid-cols-4 @5xl:gap-x-6">
                            {products.map((product, index) => (
                                <ProductCard key={product.id} product={product} eager={index < 4} />
                            ))}
                        </ul>
                    </div>
                ) : (
                    <div className="mt-4">
                        <div className="rounded-panel border border-line bg-surface p-6">
                            <h2 className="font-display text-h3 font-semibold">{t(hasFilters ? 'catalog.no_match_title' : 'catalog.empty_title')}</h2>
                            <p className="mt-1 text-small text-ink-2">{t(hasFilters ? 'catalog.no_match_body' : 'catalog.empty_body')}</p>
                            <p className="mt-3">
                                {hasFilters ? (
                                    <Link className="link touch-link" href="/products">
                                        {t('catalog.clear_filters')}
                                    </Link>
                                ) : (
                                    <Link className="link touch-link" href="/">
                                        {t('catalog.back_home')}
                                    </Link>
                                )}
                            </p>
                        </div>
                    </div>
                )}

                {pages > 1 && (
                    <div className="mt-10 flex justify-center border-t border-line pt-6">
                        <nav aria-label={t('catalog.pagination')} className="flex items-center gap-1">
                            {page > 1 ? (
                                <Link href={pageUrl(filters, page - 1)} rel="prev" aria-label={t('catalog.previous_page')} title={t('catalog.previous_page')} className="icon-btn relative">
                                    <Icon name="chevron-left" />
                                </Link>
                            ) : (
                                <span aria-disabled="true" className="icon-btn relative">
                                    <Icon name="chevron-left" />
                                </span>
                            )}
                            {Array.from({ length: pages }, (_, i) => i + 1).map((number) =>
                                number === page ? (
                                    <span
                                        key={number}
                                        aria-current="page"
                                        aria-label={t('catalog.page', { number })}
                                        className="grid h-11 w-11 place-items-center rounded-control text-[15px] font-semibold tabular-nums bg-ink text-inverse"
                                    >
                                        {number}
                                    </span>
                                ) : (
                                    <Link
                                        key={number}
                                        href={pageUrl(filters, number)}
                                        aria-label={t('catalog.page', { number })}
                                        className="grid h-11 w-11 place-items-center rounded-control text-[15px] font-semibold tabular-nums hover:bg-inset"
                                    >
                                        {number}
                                    </Link>
                                ),
                            )}
                            {page < pages ? (
                                <Link href={pageUrl(filters, page + 1)} rel="next" aria-label={t('catalog.next_page')} title={t('catalog.next_page')} className="icon-btn relative">
                                    <Icon name="chevron-right" />
                                </Link>
                            ) : (
                                <span aria-disabled="true" className="icon-btn relative">
                                    <Icon name="chevron-right" />
                                </span>
                            )}
                        </nav>
                    </div>
                )}
            </div>
        </StorefrontLayout>
    );
}
