import Icon from '@/components/Icon';
import { Pagination, StaffForm } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Entry = { product_name: string; change: number; old_stock: number; new_stock: number; reason: string; actor: string; created_at: string };

/** Stock audit (R21): every change, newest first, times in UTC. */
export default function Audit({ audit, product_id, products }: { audit: { entries: Entry[]; total: number; page: number; pages: number }; product_id: number | null; products: { id: number; name: string }[] }) {
    return (
        <StaffLayout title="Stock audit" activeNav="audit">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-h2 font-semibold">Stock audit</h1>
                    <p className="mt-1 text-small text-ink-2">Newest first · times in UTC</p>
                </div>
                <StaffForm action="/admin/audit" method="get" onChangeSubmit className="flex flex-wrap items-end gap-3">
                    <div className="w-52">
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
                </StaffForm>
            </div>
            <p className="sr-only" role="status">
                {audit.total} stock {audit.total === 1 ? 'change' : 'changes'}
            </p>
            <ul className="divide-y divide-line rounded-control border border-line bg-surface">
                {audit.entries.length > 0 ? (
                    audit.entries.map((entry, index) => (
                        <li key={index} className="grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-1 px-3 py-3 @2xl:grid-cols-[auto_1fr_auto]">
                            <span className={`mt-0.5 grid h-7 w-7 place-items-center rounded-sm ${entry.change < 0 ? 'bg-error-bg text-error' : 'bg-success-bg text-success'}`} aria-hidden="true">
                                <Icon name={entry.change < 0 ? 'arrow-down' : 'arrow-up'} size={16} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-small">
                                    <strong>{entry.product_name}</strong> <span className="tabular-nums">{(entry.change > 0 ? '+' : '') + entry.change}</span>{' '}
                                    <span className="text-ink-2 tabular-nums">
                                        ({entry.old_stock} → {entry.new_stock})
                                    </span>
                                    <span className="sr-only"> {entry.change < 0 ? 'decrease' : 'increase'}</span>
                                </p>
                                <p className="text-caption text-ink-2">
                                    {entry.reason} · by {entry.actor}
                                </p>
                            </div>
                            <time dateTime={`${entry.created_at.replace(' ', 'T')}Z`} className="col-start-2 text-caption text-ink-2 tabular-nums @2xl:col-start-3">
                                {entry.created_at.slice(0, 16)}
                            </time>
                        </li>
                    ))
                ) : (
                    <li className="px-3 py-3 text-small text-ink-2">No stock changes recorded{product_id ? ' for this product' : ''} yet.</li>
                )}
            </ul>
            <Pagination base="/admin/audit" query={product_id ? { product: product_id } : {}} page={audit.page} pages={audit.pages} />
        </StaffLayout>
    );
}
