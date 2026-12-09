import { useState } from 'react';
import FilterToggle from '@/components/FilterToggle';
import Icon from '@/components/Icon';
import { StaffForm } from '@/components/admin/ui';

const STOCK: [string, string][] = [
    ['all', 'All'],
    ['in', 'In stock'],
    ['low', 'Low stock'],
    ['out', 'Sold out'],
    ['pending', 'Pending review'],
    ['archived', 'Archived or deactivated'],
];

/**
 * Name and status filters for the product and inventory lists (apply on change; search on Enter).
 * On phones the status select sits in a Filters panel beside the search box.
 */
export default function ProductFilters({ action, q, stock, count }: { action: string; q: string; stock: string; count: number }) {
    const [filtersOpen, setFiltersOpen] = useState(false);
    return (
        <>
            <StaffForm action={action} method="get" role="search" onChangeSubmit className="v3-filterbar v3-filterbar--status mb-3">
                <div>
                    <label htmlFor="filter-q" className="sr-only">
                        Search products
                    </label>
                    <div className="relative">
                        <Icon name="search" size={20} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-2" />
                        <input placeholder="Search by name or SKU" id="filter-q" className="input pl-10" type="search" name="q" defaultValue={q} />
                    </div>
                </div>
                <FilterToggle controls="product-filters" open={filtersOpen} onToggle={() => setFiltersOpen(!filtersOpen)} active={stock !== '' && stock !== 'all' ? 1 : 0} />
                <div id="product-filters" className={`v3-filters v3-filters--merge${filtersOpen ? ' is-open' : ''}`}>
                    <div className="v3-filters__wide">
                        <label htmlFor="filter-stock" className="field-label">
                            Status
                        </label>
                        <select id="filter-stock" className="input" name="stock" defaultValue={stock}>
                            {STOCK.map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
                <button type="submit" className="btn btn--secondary justify-self-start" style={{ display: 'none' }}>
                    Apply filters
                </button>
            </StaffForm>
            <p className="sr-only" role="status">
                {count} {count === 1 ? 'product' : 'products'} shown
            </p>
        </>
    );
}
