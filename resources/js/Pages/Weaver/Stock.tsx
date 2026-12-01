import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { Dialog, Field, SelectField, StaffForm, td, Th, type Errors } from '@/components/admin/ui';
import WeaverShell, { ListingChip, WeaverStockChip } from '@/components/weaver/WeaverShell';

type Row = { id: number; name: string; listing_status: string; stock: number; low_stock_threshold: number; is_available: boolean | number };
type Values = { change: string; reason: string; note: string };
type DialogState =
    | { type: 'adjust'; product: Row; values: Values; errors: Errors }
    | { type: 'review'; product: Row; values: Values; preview: { old_stock: number; new_stock: number; change: number; reason: string; note: string } }
    | null;

/** The weaver's stock (R36): adjust → review → confirm (audited), mark sold out or available. */
export default function Stock({ products, dialog, reasons }: { products: Row[]; dialog: DialogState; reasons: string[] }) {
    let modal = null;
    if (dialog?.type === 'adjust') {
        modal = (
            <Dialog
                id="adjust-dialog"
                title="Adjust stock"
                description={dialog.product.name}
                closeHref="/weaver/stock"
                form={{ action: `/weaver/stock/${dialog.product.id}/review`, method: 'get' }}
                footer={
                    <>
                        <Link className="btn btn--secondary" href="/weaver/stock">
                            <span>Cancel</span>
                        </Link>
                        <button type="submit" className="btn btn--primary">
                            <span>Review change</span>
                        </button>
                    </>
                }
            >
                <div className="grid gap-4">
                    <p className="text-small">
                        Current stock: <strong className="tabular-nums">{dialog.product.stock}</strong>
                    </p>
                    <Field name="change" label="Change" value={dialog.values.change} errors={dialog.errors} required type="number" min={-9999} max={9999} inputMode="numeric" hint="Use a negative number to remove units." />
                    <SelectField name="reason" label="Reason" value={dialog.values.reason} options={reasons.map((r) => [r, r] as [string, string])} errors={dialog.errors} required placeholder="Choose a reason" />
                    <Field name="note" label="Note" value={dialog.values.note} errors={dialog.errors} textarea rows={2} optional maxLength={200} />
                </div>
            </Dialog>
        );
    } else if (dialog?.type === 'review') {
        const p = dialog.preview;
        const back = `/weaver/stock/${dialog.product.id}/adjust?${new URLSearchParams({ change: dialog.values.change, reason: dialog.values.reason, note: dialog.values.note })}`;
        modal = (
            <Dialog
                id="review-dialog"
                title="Confirm stock change"
                description={dialog.product.name}
                closeHref="/weaver/stock"
                form={{ action: `/weaver/products/${dialog.product.id}/stock` }}
                footer={
                    <>
                        <Link className="btn btn--secondary" href={back}>
                            <span>Back</span>
                        </Link>
                        <button type="submit" className="btn btn--primary">
                            <span>Confirm change</span>
                        </button>
                    </>
                }
            >
                <input type="hidden" name="expected_stock" value={p.old_stock} />
                <input type="hidden" name="change" value={p.change} />
                <input type="hidden" name="reason" value={p.reason} />
                <input type="hidden" name="note" value={p.note} />
                <div className="flex items-center justify-center gap-4 rounded-control bg-page py-5 text-center tabular-nums">
                    <div>
                        <p className="text-caption text-ink-2">Current</p>
                        <p className="text-h2 font-semibold">{p.old_stock}</p>
                    </div>
                    <Icon name="arrow-right" size={20} className="text-ink-2" />
                    <div>
                        <p className="text-caption text-ink-2">New</p>
                        <p className="text-h2 font-semibold">{p.new_stock}</p>
                    </div>
                </div>
                <p className="sr-only">Stock will change by {(p.change > 0 ? '+' : '') + p.change}.</p>
                <p className="mt-3 text-small">
                    Reason: <strong>{p.reason}</strong>
                </p>
                {p.note && <p className="mt-1 text-small">Note: {p.note}</p>}
            </Dialog>
        );
    }

    return (
        <WeaverShell title="Stock" activeNav="stock" dialog={modal}>
            <h1 className="mb-4 text-h2 font-semibold">Stock</h1>
            <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                <table className="w-full min-w-[640px] text-left text-small">
                    <caption className="sr-only">Stock of my bags</caption>
                    <thead>
                        <tr>
                            {['Bag', 'On hand', 'Status'].map((heading) => (
                                <Th key={heading}>{heading}</Th>
                            ))}
                            <Th>
                                <span className="sr-only">Actions</span>
                            </Th>
                        </tr>
                    </thead>
                    <tbody>
                        {products.length > 0 ? (
                            products.map((product) => (
                                <tr key={product.id} className="hover:bg-page">
                                    <td className={td}>
                                        <span className="font-semibold">{product.name}</span>
                                        {product.listing_status !== 'active' && (
                                            <span className="mt-1 block">
                                                <ListingChip status={product.listing_status} />
                                            </span>
                                        )}
                                    </td>
                                    <td className={td}>
                                        <div className="flex items-center gap-2">
                                            <span className="w-6 text-right text-small font-semibold tabular-nums">{product.stock}</span>
                                            <span className="relative h-1.5 w-16 overflow-hidden rounded-sm bg-inset" aria-hidden="true">
                                                {product.stock > 0 && (
                                                    <span
                                                        className={`absolute inset-y-0 left-0 ${product.stock <= product.low_stock_threshold ? 'bg-warning' : 'bg-success'}`}
                                                        style={{ width: `${Math.min(100, product.stock * 5)}%` }}
                                                    />
                                                )}
                                            </span>
                                        </div>
                                    </td>
                                    <td className={td}>
                                        <WeaverStockChip product={product} />
                                    </td>
                                    <td className={td}>
                                        {product.listing_status !== 'deactivated' && (
                                            <div className="flex flex-wrap justify-end gap-2">
                                                <StaffForm action={`/weaver/products/${product.id}/availability`}>
                                                    <input type="hidden" name="available" value={product.is_available ? '0' : '1'} />
                                                    <button type="submit" className="btn btn--tertiary btn--sm">
                                                        <span>{product.is_available ? 'Mark sold out' : 'Mark available'}</span>
                                                        <span className="sr-only"> {product.name}</span>
                                                    </button>
                                                </StaffForm>
                                                <Link className="btn btn--secondary btn--sm" href={`/weaver/stock/${product.id}/adjust`}>
                                                    <span>Adjust stock</span>
                                                    <span className="sr-only"> for {product.name}</span>
                                                </Link>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={4} className="px-3 py-2.5 text-ink-2">
                                    No bags yet.{' '}
                                    <Link className="link" href="/weaver/products/new">
                                        Add your first bag
                                    </Link>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </WeaverShell>
    );
}
