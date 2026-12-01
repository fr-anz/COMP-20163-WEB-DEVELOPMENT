import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { ActiveChip } from '@/components/admin/chips';
import { Dialog, Field, StaffForm, td, Th, type Errors } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Category = { id: number; name: string; slug: string; live: number; products: number; is_active: number | boolean };
type DialogState = { category: Category | null; values: { name: string }; errors: Errors } | null;

/** Categories: add, rename, deactivate (only without live products), reactivate. */
export default function Categories({ categories, dialog, max_name }: { categories: Category[]; dialog: DialogState; max_name: number }) {
    return (
        <StaffLayout
            title="Categories"
            activeNav="categories"
            dialog={
                dialog && (
                    <Dialog
                        id="category-dialog"
                        title={dialog.category ? `Rename ${dialog.category.name}` : 'Add category'}
                        closeHref="/admin/categories"
                        form={{ action: dialog.category ? `/admin/categories/${dialog.category.id}` : '/admin/categories' }}
                        footer={
                            <>
                                <Link className="btn btn--secondary" href="/admin/categories">
                                    <span>Cancel</span>
                                </Link>
                                <button type="submit" className="btn btn--primary">
                                    <span>{dialog.category ? 'Save name' : 'Add category'}</span>
                                </button>
                            </>
                        }
                    >
                        <Field name="name" label="Name" value={dialog.values.name} errors={dialog.errors} required maxLength={max_name} />
                    </Dialog>
                )
            }
        >
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <h1 className="text-h2 font-semibold">Categories</h1>
                <Link className="btn btn--primary btn--sm" href="/admin/categories/new">
                    <Icon name="plus" size={18} />
                    <span>Add category</span>
                </Link>
            </div>
            <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                <table className="w-full min-w-[420px] text-left text-small">
                    <caption className="sr-only">Categories</caption>
                    <thead>
                        <tr>
                            {['Category', 'Products', 'Status'].map((heading) => (
                                <Th key={heading}>{heading}</Th>
                            ))}
                            <Th right>
                                <span className="sr-only">Actions</span>
                            </Th>
                        </tr>
                    </thead>
                    <tbody>
                        {categories.map((category) => (
                            <tr key={category.id} className="hover:bg-page">
                                <td className={td}>
                                    <span className="font-semibold">{category.name}</span>
                                    <span className="block text-caption text-ink-2">{category.slug}</span>
                                </td>
                                <td className={`${td} tabular-nums`}>
                                    {category.live} live · {category.products} total
                                </td>
                                <td className={td}>
                                    <ActiveChip active={category.is_active} />
                                </td>
                                <td className={`${td} text-right`}>
                                    <div className="flex flex-wrap items-center justify-end gap-1">
                                        <Link href={`/admin/categories/${category.id}/edit`} aria-label={`Rename ${category.name}`} title={`Rename ${category.name}`} className="icon-btn relative">
                                            <Icon name="edit" />
                                        </Link>
                                        <StaffForm action={`/admin/categories/${category.id}/${category.is_active ? 'deactivate' : 'reactivate'}`}>
                                            {category.is_active && category.live > 0 ? (
                                                <>
                                                    <button type="submit" className="btn btn--tertiary btn--sm" aria-describedby={`cat-${category.id}-live`} disabled>
                                                        Deactivate
                                                    </button>
                                                    <span id={`cat-${category.id}-live`} className="sr-only">
                                                        Not available while it has live products.
                                                    </span>
                                                </>
                                            ) : (
                                                <button type="submit" className={`btn ${category.is_active ? 'btn--tertiary' : 'btn--secondary'} btn--sm`}>
                                                    {category.is_active ? 'Deactivate' : 'Reactivate'}
                                                    <span className="sr-only"> {category.name}</span>
                                                </button>
                                            )}
                                        </StaffForm>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="mt-2 text-caption text-ink-2">
                A category with live products cannot be deactivated. Deactivated categories leave the catalog filter and are not offered for new products.
            </p>
        </StaffLayout>
    );
}
