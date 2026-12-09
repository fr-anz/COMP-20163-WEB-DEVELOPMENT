import { Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import FilterToggle from '@/components/FilterToggle';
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

/** Query string for a filter state and page, leaving out defaults. */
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

/** Collection (R2), Figma HABI v3: search, category, fiber, region, sort, hide sold out; pages of results. */
export default function Products({ meta, products, total, page, pages, filters, categories, fibers, regions }: Props) {
    const { t, tn } = useT();
    const [form, setForm] = useState<Filters>(filters);
    useEffect(() => {
        setForm(filters);
    }, [filters]);
    const [loading, setLoading] = useState(false);
    const searchInput = useRef<HTMLInputElement>(null);
    const searchTimer = useRef<number | undefined>(undefined);

    const apply = (next: Filters) => {
        window.clearTimeout(searchTimer.current);
        setForm(next);
        router.get('/products', query(next), {
            preserveScroll: true,
            preserveState: true,
            replace: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });
    };
    const change = (field: keyof Filters, value: string | boolean) => apply({ ...form, [field]: value });
    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        apply(form);
    };
    // Search as you type: results follow a short pause in typing (Enter or leaving the
    // field still applies at once).
    const onSearch = (value: string) => {
        const next = { ...form, q: value };
        setForm(next);
        window.clearTimeout(searchTimer.current);
        searchTimer.current = window.setTimeout(() => {
            if (value.trim() !== filters.q.trim()) {
                apply(next);
            }
        }, 400);
    };
    useEffect(() => () => window.clearTimeout(searchTimer.current), []);

    // The header search icon links to /products#collection-search: land in the field, ready to type.
    useEffect(() => {
        if (window.location.hash === '#collection-search') {
            searchInput.current?.focus();
        }
    }, []);

    // Dropdown filters that differ from the defaults (the count on the phone Filters button).
    const activeFilters = [filters.category, filters.fiber, filters.region, filters.sort !== 'featured' ? filters.sort : ''].filter(Boolean).length;
    const [filtersOpen, setFiltersOpen] = useState(false);

    const hasFilters =
        filters.q !== '' || filters.category !== '' || filters.fiber !== '' || filters.region !== '' || filters.sort !== 'featured' || filters.hide_sold_out;

    return (
        <StorefrontLayout meta={meta} activeNav="collection">
            <div className="v3 v3-page">
            <div className="v3-catalog">
                <h1 className="v3-catalog__title v3-gradient-text--diagonal">{t('catalog.title')}</h1>

                <form role="search" method="get" action="/products" onSubmit={onSubmit} className="mt-6">
                    <div className="v3-filterbar v3-filterbar--catalog">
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
                                    ref={searchInput}
                                    enterKeyHint="search"
                                    autoComplete="off"
                                    onChange={(event) => onSearch(event.target.value)}
                                    onBlur={() => form.q !== filters.q && apply(form)}
                                />
                            </div>
                        </div>
                        <FilterToggle
                            controls="collection-filters"
                            open={filtersOpen}
                            onToggle={() => setFiltersOpen(!filtersOpen)}
                            active={activeFilters}
                            label={t('catalog.filters')}
                            activeLabel={t('catalog.filters_active')}
                        />
                        <div id="collection-filters" className={`v3-filters v3-filters--catalog${filtersOpen ? ' is-open' : ''}`}>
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
                            {activeFilters > 0 && (
                                <button type="button" className="btn btn--secondary v3-filters__wide v3-filters__clear inline-flex" onClick={() => apply({ ...form, category: '', fiber: '', region: '', sort: 'featured' })}>
                                    {t('catalog.clear_filters')}
                                </button>
                            )}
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

                <div className="v3-results" aria-busy={loading || undefined}>
                {products.length > 0 ? (
                    <div className="mt-4">
                        <h2 className="sr-only">{t('catalog.bags_heading')}</h2>
                        <ul className="v3-cards">
                            {products.map((product, index) => (
                                <ProductCard key={product.id} product={product} eager={index < 4} index={index} />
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
                                    <Link prefetch className="link touch-link" href="/products">
                                        {t('catalog.clear_filters')}
                                    </Link>
                                ) : (
                                    <Link prefetch className="link touch-link" href="/">
                                        {t('catalog.back_home')}
                                    </Link>
                                )}
                            </p>
                        </div>
                    </div>
                )}
                </div>

                {pages > 1 && (
                    <div className="v3-pages">
                        <nav aria-label={t('catalog.pagination')} className="flex items-center gap-1">
                            {page > 1 ? (
                                <Link prefetch href={pageUrl(filters, page - 1)} rel="prev" aria-label={t('catalog.previous_page')} title={t('catalog.previous_page')} className="icon-btn relative">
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
                                        prefetch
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
                                <Link prefetch href={pageUrl(filters, page + 1)} rel="next" aria-label={t('catalog.next_page')} title={t('catalog.next_page')} className="icon-btn relative">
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
            </div>
        </StorefrontLayout>
    );
}
