import { Link } from '@inertiajs/react';
import { useState } from 'react';
import FilterToggle from '@/components/FilterToggle';
import { Pagination, StaffForm, td, Th } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Entry = { product_name: string; change: number; old_stock: number; new_stock: number; reason: string; actor: string; created_at: string };

/** Stored timestamps are UTC ("2026-12-05 03:20:08"); show them in the viewer's time zone. */
const when = (stamp: string) =>
    new Date(`${stamp.replace(' ', 'T')}Z`).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Stock audit (R21): every stock change, newest first, one row per change. */
export default function Audit({ audit, product_id, products }: { audit: { entries: Entry[]; total: number; page: number; pages: number }; product_id: number | null; products: { id: number; name: string }[] }) {
    const [filtersOpen, setFiltersOpen] = useState(false);
    return (
        <StaffLayout title="Stock audit" activeNav="audit">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 @4xl:items-end">
                <h1 className="text-h2 font-semibold">Stock audit</h1>
                <FilterToggle controls="audit-filters" open={filtersOpen} onToggle={() => setFiltersOpen(!filtersOpen)} active={product_id ? 1 : 0} />
                <StaffForm id="audit-filters" action="/admin/audit" method="get" onChangeSubmit className={`v3-filters${filtersOpen ? ' is-open' : ''}`}>
                    <div className="v3-filters__wide">
                        <label htmlFor="filter-product" className="field-label">
                            Product
                        </label>
                        <select id="filter-product" name="product" className="input" defaultValue={product_id ?? ''}>
                            <option value="">All products</option>
                            {products.map((product) => (
                                <option key={product.id} value={product.id}>
                                    {product.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    {product_id && (
                        <Link href="/admin/audit" className="btn btn--secondary v3-filters__wide inline-flex">
                            Clear filter
                        </Link>
                    )}
                </StaffForm>
            </div>
            <p className="sr-only" role="status">
                {audit.total} stock {audit.total === 1 ? 'change' : 'changes'}
            </p>
            <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                <table className="w-full min-w-[640px] text-left text-small">
                    <caption className="sr-only">Stock changes, newest first</caption>
                    <thead>
                        <tr>
                            {['Date', 'Product', 'What happened', 'Units', 'Stock before', 'Stock after', 'By'].map((heading) => (
                                <Th key={heading}>{heading}</Th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {audit.entries.length > 0 ? (
                            audit.entries.map((entry, index) => (
                                <tr key={index} className="hover:bg-page">
                                    <td className={`${td} whitespace-nowrap text-ink-2 tabular-nums`}>
                                        <time dateTime={`${entry.created_at.replace(' ', 'T')}Z`}>{when(entry.created_at)}</time>
                                    </td>
                                    <td className={`${td} font-semibold`}>{entry.product_name}</td>
                                    <td className={td}>{entry.reason}</td>
                                    <td className={`${td} whitespace-nowrap font-semibold tabular-nums ${entry.change < 0 ? 'text-error' : 'text-success'}`}>
                                        {entry.change < 0 ? `${-entry.change} out` : `${entry.change} in`}
                                    </td>
                                    <td className={`${td} tabular-nums`}>{entry.old_stock}</td>
                                    <td className={`${td} font-semibold tabular-nums`}>{entry.new_stock}</td>
                                    <td className={`${td} break-words`}>{entry.actor}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={7} className="px-3 py-2.5 text-ink-2">
                                    No stock changes recorded{product_id ? ' for this product' : ''} yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <Pagination base="/admin/audit" query={product_id ? { product: product_id } : {}} page={audit.page} pages={audit.pages} />
        </StaffLayout>
    );
}
