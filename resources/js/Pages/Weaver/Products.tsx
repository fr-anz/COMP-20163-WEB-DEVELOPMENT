import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import ImagePicker from '@/components/admin/ImagePicker';
import { Dialog, ErrorSummary, Field, money, SelectField, td, Th, type Errors } from '@/components/admin/ui';
import WeaverShell, { ListingChip, WeaverStockChip } from '@/components/weaver/WeaverShell';

type Row = {
    id: number;
    name: string;
    category: string;
    fiber: string;
    image_path: string | null;
    price_centavos: number;
    listing_status: string;
    stock: number;
    low_stock_threshold: number;
    is_available: boolean | number;
    images?: { path: string }[];
};
type DialogState = { type: 'product'; product: Row | null; values: Record<string, string>; errors: Errors } | { type: 'archive'; product: Row } | null;
type Props = { products: Row[]; dialog: DialogState; listing_labels: Record<string, string>; options: { categories: Record<string, string>; fibers: Record<string, string> } };

/** The weaver's own bags (R34): add (reviewed by Habi before going live), edit, remove. */
export default function Products({ products, dialog, listing_labels, options }: Props) {
    return (
        <WeaverShell title="My bags" activeNav="products" dialog={dialog && <BagDialog dialog={dialog} labels={listing_labels} options={options} />}>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <h1 className="text-h2 font-semibold">My bags</h1>
                <Link className="btn btn--primary btn--sm" href="/weaver/products/new">
                    <Icon name="plus" size={18} />
                    <span>Add bag</span>
                </Link>
            </div>
            <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                <table className="w-full min-w-[640px] text-left text-small">
                    <caption className="sr-only">My bags</caption>
                    <thead>
                        <tr>
                            {['Bag', 'Price', 'Listing', 'Stock'].map((heading) => (
                                <Th key={heading}>{heading}</Th>
                            ))}
                            <Th>
                                <span className="sr-only">Actions</span>
                            </Th>
                        </tr>
                    </thead>
                    <tbody>
                        {products.length > 0 ? (
                            products.map((product) => {
                                const locked = product.listing_status === 'deactivated';
                                const verb = locked ? 'View' : 'Edit';
                                return (
                                    <tr key={product.id} className="hover:bg-page">
                                        <td className={td}>
                                            <div className="flex items-center gap-3">
                                                <div className="h-12 w-10 flex-none overflow-hidden rounded-sm border border-line bg-[#F3EEE4]">
                                                    {product.image_path && <img src={product.image_path} alt="" width="40" height="48" loading="lazy" className="block h-full w-full object-contain" />}
                                                </div>
                                                <span className="font-semibold">
                                                    {product.name}
                                                    <span className="block text-caption font-normal text-ink-2">
                                                        {product.category} · {options.fibers[product.fiber] ?? product.fiber}
                                                    </span>
                                                </span>
                                            </div>
                                        </td>
                                        <td className={`${td} tabular-nums`}>{money(product.price_centavos)}</td>
                                        <td className={td}>
                                            <ListingChip status={product.listing_status} />
                                        </td>
                                        <td className={td}>
                                            <WeaverStockChip product={product} />
                                        </td>
                                        <td className={`${td} text-right`}>
                                            <Link href={`/weaver/products/${product.id}/edit`} aria-label={`${verb} ${product.name}`} title={`${verb} ${product.name}`} className="icon-btn relative">
                                                <Icon name={locked ? 'eye' : 'edit'} />
                                            </Link>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan={5} className="px-3 py-2.5 text-ink-2">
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

function BagDialog({ dialog, labels, options }: { dialog: NonNullable<DialogState>; labels: Record<string, string>; options: Props['options'] }) {
    if (dialog.type !== 'product') {
        return (
            <Dialog
                id="archive-dialog"
                title={`Remove ${dialog.product.name}?`}
                description="It will be hidden from the shop. Order history is kept."
                closeHref="/weaver/products"
                form={{ action: `/weaver/products/${dialog.product.id}/archive` }}
                footer={
                    <>
                        <Link className="btn btn--secondary" href="/weaver/products">
                            <span>Cancel</span>
                        </Link>
                        <button type="submit" className="btn btn--destructive">
                            <span>Remove bag</span>
                        </button>
                    </>
                }
            />
        );
    }
    const { product, values: v, errors: e } = dialog;
    const locked = product?.listing_status === 'deactivated';
    return (
        <Dialog
            id="product-dialog"
            title={locked && product ? product.name : product ? 'Edit bag' : 'Add bag'}
            description={product ? `${product.name} · ${labels[product.listing_status] ?? product.listing_status}` : 'New bags are reviewed by Habi before they appear in the shop.'}
            closeHref="/weaver/products"
            wide
            form={{ action: product ? `/weaver/products/${product.id}` : '/weaver/products' }}
            footer={
                <>
                    {product && ['pending_review', 'active'].includes(product.listing_status) && (
                        <Link className="btn btn--destructive mr-auto" href={`/weaver/products/${product.id}/archive`}>
                            Remove…
                        </Link>
                    )}
                    <Link className="btn btn--secondary" href="/weaver/products">
                        <span>{locked ? 'Close' : 'Cancel'}</span>
                    </Link>
                    {!locked && (
                        <button type="submit" className="btn btn--primary">
                            <span>{product ? 'Save bag' : 'Add bag'}</span>
                        </button>
                    )}
                </>
            }
        >
            {locked && (
                <div className="mb-4 flex gap-3 rounded-control border px-4 py-3 bg-error-bg text-error border-error/30" role="status">
                    <Icon name="lock" size={20} className="mt-0.5 flex-none" />
                    <p className="text-small font-medium">Deactivated by Habi. This listing can no longer be changed.</p>
                </div>
            )}
            {Object.keys(e).length > 0 && (
                <div className="mb-4">
                    <ErrorSummary errors={e} />
                </div>
            )}
            <fieldset className="grid gap-4" disabled={locked}>
                <Field name="name" label="Bag name" value={v.name} errors={e} required maxLength={80} />
                <div className="grid grid-cols-2 gap-4">
                    <SelectField name="category" label="Category" value={v.category} options={options.categories} errors={e} />
                    <SelectField name="fiber" label="Fiber" value={v.fiber} options={options.fibers} errors={e} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <Field name="price" label="Price (PHP)" value={v.price} errors={e} required inputMode="decimal" placeholder="1650.00" />
                    {product ? (
                        <div>
                            <p className="field-label">Stock</p>
                            <p className="flex min-h-11 items-center gap-2 text-small">
                                <strong className="tabular-nums">{product.stock}</strong>
                                {!locked && (
                                    <Link className="link" href={`/weaver/stock/${product.id}/adjust`}>
                                        Change in Stock
                                    </Link>
                                )}
                            </p>
                        </div>
                    ) : (
                        <Field name="stock" label="Starting stock" value={v.stock} errors={e} required type="number" min={0} max={9999} inputMode="numeric" />
                    )}
                </div>
                <Field name="low_stock_threshold" label="Low-stock threshold" value={v.low_stock_threshold} errors={e} required type="number" min={0} max={99} inputMode="numeric" />
                <Field name="materials" label="Materials" value={v.materials} errors={e} required maxLength={200} placeholder="e.g. Tikog with cotton lining" />
                <Field name="place_of_make" label="Place of make" value={v.place_of_make} errors={e} required maxLength={200} />
                <div className="grid gap-4 @2xl:grid-cols-2">
                    <Field name="community" label="Community" value={v.community} errors={e} maxLength={120} />
                    <Field name="region" label="Region" value={v.region} errors={e} maxLength={120} />
                </div>
                <Field name="technique" label="Weaving technique" value={v.technique} errors={e} maxLength={120} />
                <Field name="description" label="Description" value={v.description} errors={e} textarea rows={3} maxLength={2000} />
                <Field name="story" label="Story" value={v.story} errors={e} textarea rows={4} maxLength={4000} />
                <fieldset>
                    <legend className="field-label">Dimensions (cm)</legend>
                    <div className="grid grid-cols-3 gap-3">
                        <Field name="width" label="Width" value={v.width} errors={e} required type="number" min={1} max={200} inputMode="numeric" />
                        <Field name="height" label="Height" value={v.height} errors={e} required type="number" min={1} max={200} inputMode="numeric" />
                        <Field name="depth" label="Depth" value={v.depth} errors={e} required type="number" min={1} max={200} inputMode="numeric" />
                    </div>
                </fieldset>
                <div>
                    <p className="field-label" id="f-image-title">
                        Photo
                        {!product && (
                            <span className="ml-1 text-error" aria-hidden="true">
                                *
                            </span>
                        )}
                    </p>
                    <ImagePicker current={product?.images?.[0]?.path ?? null} currentAlt="Current main photo" label={product ? 'Replace photo' : 'Upload photo'} error={e.image} />
                </div>
            </fieldset>
        </Dialog>
    );
}
