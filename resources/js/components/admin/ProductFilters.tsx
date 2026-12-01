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

/** Name and status filters for the product and inventory lists (apply on change; search on Enter). */
export default function ProductFilters({ action, q, stock, count }: { action: string; q: string; stock: string; count: number }) {
    return (
        <>
            <StaffForm action={action} method="get" role="search" onChangeSubmit className="mb-3 grid gap-3 @2xl:grid-cols-[minmax(0,1fr)_200px] @2xl:items-end">
                <div>
                    <label htmlFor="filter-q" className="field-label">
                        Filter by name
                    </label>
                    <div className="relative">
                        <Icon name="search" size={20} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-2" />
                        <input placeholder="e.g. Sinag or HBI-TOT" id="filter-q" className="input pl-10" type="search" name="q" defaultValue={q} />
                    </div>
                </div>
                <div>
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
