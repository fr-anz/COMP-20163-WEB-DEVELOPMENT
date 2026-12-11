import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import ImagePicker from '@/components/admin/ImagePicker';
import ProductFilters from '@/components/admin/ProductFilters';
import { ListingChip } from '@/components/admin/chips';
import { Dialog, ErrorSummary, Field, FieldError, money, SelectField, StaffForm, td, Th, type Errors } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Row = {
    id: number;
    name: string;
    sku: string;
    image_path: string | null;
    weaver_name: string;
    category: string;
    price_centavos: number;
    stock: number;
    low_stock_threshold: number;
    is_active: boolean | number;
    listing_status: string;
    order_count?: number;
};
type FullProduct = Row & { images: { path: string }[] };
type Values = Record<string, string | boolean | string[]>;
type Options = {
    weavers: [string, string][];
    categories: [string, string][];
    fibers: Record<string, string>;
    shapes: Record<string, string>;
    handle_styles: Record<string, string>;
    materials: Record<string, string>;
    linings: Record<string, string>;
    pockets: Record<string, string>;
    demo_images: string[];
};
type DialogState =
    | { type: 'product'; product: FullProduct | null; values: Values; errors: Errors; message: string | null }
    | { type: 'archive' | 'deactivate' | 'delete'; product: Row }
    | null;

type Props = { products: Row[]; q: string; stock: string; list_query: string; dialog: DialogState; options: Options };

const str = (value: unknown) => (typeof value === 'string' ? value : '');

/** Products (R17–R18, R34 review): list, add/edit dialog, approve, archive, deactivate, restore, delete. */
export default function Products({ products, q, stock, list_query, dialog, options }: Props) {
    const close = `/admin/products${list_query}`;
    return (
        <StaffLayout title="Products" activeNav="products" dialog={dialog && <ProductDialog dialog={dialog} options={options} listQuery={list_query} close={close} />}>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <h1 className="text-h2 font-semibold">Products</h1>
                <Link className="btn btn--primary btn--sm" href={`/admin/products/new${list_query}`}>
                    <Icon name="plus" size={18} />
                    <span>Add product</span>
                </Link>
            </div>
            <ProductFilters action="/admin/products" q={q} stock={stock} count={products.length} />
            <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                <table className="w-full min-w-[640px] text-left text-small">
                    <caption className="sr-only">Products</caption>
                    <thead>
                        <tr>
                            {['Product', 'Weaver', 'Category', 'Price', 'Status'].map((heading) => (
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
                                        <div className="flex items-center gap-3">
                                            <div className="h-12 w-10 flex-none overflow-hidden rounded-sm border border-line bg-[#F3EEE4]">
                                                {product.image_path && <img src={product.image_path} alt="" width="40" height="48" loading="lazy" className="block h-full w-full object-contain" />}
                                            </div>
                                            <span className="font-semibold">
                                                {product.name}
                                                <span className="block text-caption font-normal text-ink-2">{product.sku}</span>
                                            </span>
                                        </div>
                                    </td>
                                    <td className={td}>{product.weaver_name}</td>
                                    <td className={td}>{product.category}</td>
                                    <td className={`${td} tabular-nums`}>{money(product.price_centavos)}</td>
                                    <td className={td}>
                                        <ListingChip product={product} />
                                    </td>
                                    <td className={`${td} text-right`}>
                                        <div className="flex items-center justify-end gap-1">
                                            {product.listing_status === 'pending_review' && (
                                                <StaffForm action={`/admin/products/${product.id}/approve${list_query}`}>
                                                    <button type="submit" className="btn btn--secondary btn--sm">
                                                        Approve<span className="sr-only"> {product.name}</span>
                                                    </button>
                                                </StaffForm>
                                            )}
                                            <Link href={`/admin/products/${product.id}/edit${list_query}`} aria-label={`Edit ${product.name}`} title={`Edit ${product.name}`} className="icon-btn relative">
                                                <Icon name="edit" />
                                            </Link>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={6} className="px-3 py-2.5 text-ink-2">
                                    No products match these filters.{' '}
                                    <Link className="link" href="/admin/products">
                                        Show all products
                                    </Link>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </StaffLayout>
    );
}

function ProductDialog({ dialog, options, listQuery, close }: { dialog: NonNullable<DialogState>; options: Options; listQuery: string; close: string }) {
    if (dialog.type === 'delete') {
        const orders = dialog.product.order_count ?? 0;
        if (orders > 0) {
            return (
                <Dialog
                    id="delete-dialog"
                    title={`Cannot delete ${dialog.product.name}`}
                    description={`This product appears in ${orders} order ${orders === 1 ? 'item' : 'items'} and cannot be permanently deleted. Archive it instead to hide it from the storefront while keeping order history.`}
                    closeHref={close}
                    footer={
                        <>
                            <Link className="btn btn--secondary" href={close}>
                                <span>Close</span>
                            </Link>
                            {dialog.product.is_active && (
                                <Link className="btn btn--destructive" href={`/admin/products/${dialog.product.id}/archive${listQuery}`}>
                                    <span>Archive instead…</span>
                                </Link>
                            )}
                        </>
                    }
                />
            );
        }
        return (
            <Dialog
                id="delete-dialog"
                title={`Delete ${dialog.product.name}?`}
                description="This permanently removes the product, its stock history, uploaded photo, and generated 3D model. This cannot be undone."
                closeHref={close}
                form={{ action: `/admin/products/${dialog.product.id}/delete${listQuery}` }}
                footer={
                    <>
                        <Link className="btn btn--secondary" href={close}>
                            <span>Cancel</span>
                        </Link>
                        <button type="submit" className="btn btn--destructive">
                            <span>Delete product</span>
                        </button>
                    </>
                }
            />
        );
    }

    if (dialog.type !== 'product') {
        const archive = dialog.type === 'archive';
        return (
            <Dialog
                id={`${dialog.type}-dialog`}
                title={`${archive ? 'Archive' : 'Deactivate'} ${dialog.product.name}?`}
                description={archive ? 'It will be hidden from the storefront. Order history is kept.' : 'It stays hidden from the storefront and the weaver can no longer edit it. Restore brings it back.'}
                closeHref={close}
                form={{ action: `/admin/products/${dialog.product.id}/${dialog.type}${listQuery}` }}
                footer={
                    <>
                        <Link className="btn btn--secondary" href={close}>
                            <span>Cancel</span>
                        </Link>
                        <button type="submit" className="btn btn--destructive">
                            <span>{archive ? 'Archive product' : 'Deactivate listing'}</span>
                        </button>
                    </>
                }
            />
        );
    }

    const { product, values: v, errors: e } = dialog;
    const demo = Object.fromEntries(
        options.demo_images.map((path) => {
            const base = (path.split('/').pop() ?? '').replace('.svg', '').replace(/-/g, ' ');
            return [path, `${base.replace(/\b\w/g, (c) => c.toUpperCase())} illustration`];
        }),
    );
    const pockets = Array.isArray(v.pockets) ? v.pockets : [];
    const current = product?.images?.[0]?.path ?? null;
    const restorable = product && !product.is_active && product.listing_status !== 'pending_review';

    return (
        <>
            <Dialog
                id="product-dialog"
                title={product ? 'Edit product' : 'Add product'}
                description={product ? `${product.name} (${product.sku})` : 'New bag'}
                closeHref={close}
                wide
                form={{ action: `${product ? `/admin/products/${product.id}` : '/admin/products'}${listQuery}` }}
                footer={
                    <>
                        {product && (
                            <div className="mr-auto flex flex-wrap items-center gap-2">
                                {product.is_active ? (
                                    <Link className="btn btn--secondary" href={`/admin/products/${product.id}/archive${listQuery}`}>
                                        Archive…
                                    </Link>
                                ) : product.listing_status === 'pending_review' ? (
                                    <Link className="btn btn--secondary" href={`/admin/products/${product.id}/deactivate${listQuery}`}>
                                        Deactivate…
                                    </Link>
                                ) : (
                                    <button type="submit" form="restore-form" className="btn btn--secondary">
                                        Restore to storefront
                                    </button>
                                )}
                                <Link className="btn btn--destructive" href={`/admin/products/${product.id}/delete${listQuery}`}>
                                    Delete…
                                </Link>
                            </div>
                        )}
                        <Link className="btn btn--secondary" href={close}>
                            <span>Cancel</span>
                        </Link>
                        <button type="submit" className="btn btn--primary">
                            <span>{product ? 'Save product' : 'Add product'}</span>
                        </button>
                    </>
                }
            >
                {Object.keys(e).length > 0 && (
                    <div className="mb-4">
                        <ErrorSummary errors={e} />
                    </div>
                )}
                <div className="grid gap-4">
                    <Field name="name" label="Product name" value={str(v.name)} errors={e} required maxLength={80} />
                    <div className="grid grid-cols-2 gap-4">
                        <SelectField name="weaver_id" label="Weaver" value={str(v.weaver_id)} options={options.weavers} errors={e} required placeholder="Choose a weaver" />
                        <SelectField name="category_id" label="Category" value={str(v.category_id)} options={options.categories} errors={e} required placeholder="Choose a category" />
                    </div>
                    <Field name="sku" label="SKU" value={str(v.sku)} errors={e} required maxLength={32} autoComplete="off" inputClassName="uppercase" />
                    <div className="grid grid-cols-2 gap-4">
                        <Field name="price" label="Price (PHP)" value={str(v.price)} errors={e} required inputMode="decimal" placeholder="1650.00" />
                        {product ? (
                            <div>
                                <p className="field-label">Stock</p>
                                <p className="flex min-h-11 items-center gap-2 text-small">
                                    <strong className="tabular-nums">{product.stock}</strong>
                                    <Link className="link" href={`/admin/inventory/${product.id}/adjust`}>
                                        Adjust in Inventory
                                    </Link>
                                </p>
                            </div>
                        ) : (
                            <Field name="stock" label="Starting stock" value={str(v.stock)} errors={e} required type="number" min={0} max={9999} inputMode="numeric" />
                        )}
                    </div>
                    <Field
                        name="low_stock_threshold"
                        label="Low-stock threshold"
                        value={str(v.low_stock_threshold)}
                        errors={e}
                        required
                        type="number"
                        min={0}
                        max={99}
                        inputMode="numeric"
                        hint="Shows “Only N left” and a dashboard alert at or below this."
                    />
                    <Field name="description" label="Description" value={str(v.description)} errors={e} textarea rows={3} maxLength={2000} />
                    <fieldset className="grid gap-4 rounded-control border border-line p-3">
                        <legend className="px-1 text-small font-semibold">Heritage</legend>
                        <div className="grid grid-cols-2 gap-4">
                            <SelectField name="fiber" label="Fiber" value={str(v.fiber)} options={options.fibers} errors={e} required />
                            <Field name="technique" label="Weaving technique" value={str(v.technique)} errors={e} maxLength={120} optional />
                            <Field name="community" label="Community" value={str(v.community)} errors={e} maxLength={120} optional />
                            <Field name="region" label="Region" value={str(v.region)} errors={e} maxLength={120} optional />
                        </div>
                        <Field name="story" label="Story" value={str(v.story)} errors={e} textarea rows={4} maxLength={4000} optional hint="Plain text. Leave a blank line between paragraphs." />
                    </fieldset>
                    <Field name="materials" label="Materials label" value={str(v.materials)} errors={e} required maxLength={200} />
                    <Field name="place_of_make" label="Place-of-make label" value={str(v.place_of_make)} errors={e} required maxLength={200} />
                    <fieldset>
                        <legend className="field-label">Dimensions (cm)</legend>
                        <div className="grid grid-cols-3 gap-3">
                            <Field name="width" label="Width" value={str(v.width)} errors={e} required type="number" min={1} max={200} inputMode="numeric" />
                            <Field name="height" label="Height" value={str(v.height)} errors={e} required type="number" min={1} max={200} inputMode="numeric" />
                            <Field name="depth" label="Depth" value={str(v.depth)} errors={e} required type="number" min={1} max={200} inputMode="numeric" />
                        </div>
                    </fieldset>
                    <fieldset className="grid gap-4 rounded-control border border-line p-3">
                        <legend className="px-1 text-small font-semibold">3D model</legend>
                        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-small">
                            <input className="check" type="checkbox" name="has_3d" value="1" defaultChecked={Boolean(v.has_3d)} />
                            Show a 3D model on the product page
                        </label>
                        <div className="grid grid-cols-2 gap-4">
                            <SelectField name="shape" label="Shape" value={str(v.shape)} options={options.shapes} errors={e} />
                            <SelectField name="handle_style" label="Handles" value={str(v.handle_style)} options={options.handle_styles} errors={e} />
                            <SelectField name="material" label="Surface" value={str(v.material)} options={options.materials} errors={e} />
                            <SelectField name="lining" label="Lining" value={str(v.lining)} options={options.linings} errors={e} />
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                            <Field name="color_body" label="Body" value={str(v.color_body)} errors={e} type="color" inputClassName="h-11 p-1" />
                            <Field name="color_trim" label="Trim" value={str(v.color_trim)} errors={e} type="color" inputClassName="h-11 p-1" />
                            <Field name="color_lining" label="Lining" value={str(v.color_lining)} errors={e} type="color" inputClassName="h-11 p-1" />
                        </div>
                        <fieldset aria-describedby={e.pockets ? 'f-pockets-err' : undefined}>
                            <legend id="f-pockets" className="field-label" tabIndex={-1}>
                                Pockets
                            </legend>
                            <div className="grid gap-x-3 @2xl:grid-cols-2">
                                {Object.entries(options.pockets).map(([key, label]) => (
                                    <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-small">
                                        <input className="check" type="checkbox" name="pockets[]" value={key} defaultChecked={pockets.includes(key)} />
                                        {label}
                                    </label>
                                ))}
                            </div>
                            <FieldError id="f-pockets" message={e.pockets} />
                        </fieldset>
                    </fieldset>
                    <div>
                        <p className="field-label" id="f-image">
                            Images
                        </p>
                        <ImagePicker current={current} error={e.image} />
                        <SelectField
                            name="demo_image"
                            label={product ? 'Or switch to an existing illustration' : 'Or use an existing illustration'}
                            value={str(v.demo_image)}
                            options={demo}
                            errors={e}
                            placeholder={product ? 'Keep the current image' : 'Choose an illustration'}
                            className="mt-3"
                        />
                    </div>
                    <p className="text-caption text-ink-2">
                        {product ? 'Stock is changed from Inventory so every change is audited.' : 'Starting stock is recorded in the stock audit; later changes happen in Inventory.'}
                    </p>
                </div>
            </Dialog>
            {restorable && <StaffForm id="restore-form" action={`/admin/products/${product.id}/restore${listQuery}`} hidden children={null} />}
        </>
    );
}
