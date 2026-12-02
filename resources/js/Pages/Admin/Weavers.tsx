import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { ActiveChip } from '@/components/admin/chips';
import { Dialog, Field, StaffForm, td, Th, type Errors } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Weaver = { id: number; display_name: string; slug: string; email: string; community: string; region: string; products: number; pending: number; is_active: number | boolean };
type DialogState = { type: 'password'; weaver: Weaver; errors: Errors } | { type: 'deactivate'; weaver: Weaver } | null;

/** Weaver accounts (R34–R35): add, edit, set password, deactivate, reactivate. */
export default function Weavers({ weavers, dialog, min_password }: { weavers: Weaver[]; dialog: DialogState; min_password: number }) {
    const cancel = (
        <Link className="btn btn--secondary" href="/admin/weavers">
            <span>Cancel</span>
        </Link>
    );
    const modal =
        dialog?.type === 'password' ? (
            <Dialog
                id="password-dialog"
                title={`Set password for ${dialog.weaver.display_name}`}
                description="The current password stops working. Leave the field empty to generate one; it is shown once."
                closeHref="/admin/weavers"
                form={{ action: `/admin/weavers/${dialog.weaver.id}/password` }}
                footer={
                    <>
                        {cancel}
                        <button type="submit" className="btn btn--primary">
                            <span>Set password</span>
                        </button>
                    </>
                }
            >
                <Field name="password" label="New password" value="" errors={dialog.errors} type="password" autoComplete="new-password" optional hint={`At least ${min_password} characters.`} />
            </Dialog>
        ) : dialog?.type === 'deactivate' ? (
            <Dialog
                id="deactivate-dialog"
                title={`Deactivate ${dialog.weaver.display_name}?`}
                description="They can no longer sign in and are signed out on their next request. Orders and products are kept; reactivate at any time."
                closeHref="/admin/weavers"
                form={{ action: `/admin/weavers/${dialog.weaver.id}/deactivate` }}
                footer={
                    <>
                        {cancel}
                        <button type="submit" className="btn btn--destructive">
                            <span>Deactivate weaver</span>
                        </button>
                    </>
                }
            />
        ) : null;

    return (
        <StaffLayout title="Weavers" activeNav="weavers" dialog={modal}>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <h1 className="text-h2 font-semibold">Weavers</h1>
                <Link className="btn btn--primary btn--sm" href="/admin/weavers/new">
                    <Icon name="plus" size={18} />
                    <span>Add weaver</span>
                </Link>
            </div>
            <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                <table className="w-full min-w-[640px] text-left text-small">
                    <caption className="sr-only">Weavers</caption>
                    <thead>
                        <tr>
                            {['Weaver', 'Sign-in email', 'Community', 'Products', 'Status'].map((heading) => (
                                <Th key={heading}>{heading}</Th>
                            ))}
                            <Th right>
                                <span className="sr-only">Actions</span>
                            </Th>
                        </tr>
                    </thead>
                    <tbody>
                        {weavers.length > 0 ? (
                            weavers.map((weaver) => (
                                <tr key={weaver.id} className="hover:bg-page">
                                    <td className={td}>
                                        <span className="font-semibold">{weaver.display_name}</span>
                                        <span className="block text-caption text-ink-2">{weaver.slug}</span>
                                    </td>
                                    <td className={`${td} break-words`}>{weaver.email}</td>
                                    <td className={td}>{[weaver.community, weaver.region].filter(Boolean).join(' · ')}</td>
                                    <td className={`${td} tabular-nums`}>
                                        {weaver.products}
                                        {weaver.pending > 0 && (
                                            <>
                                                {' · '}
                                                <Link className="link" href="/admin/products?stock=pending">
                                                    {weaver.pending} pending
                                                </Link>
                                            </>
                                        )}
                                    </td>
                                    <td className={td}>
                                        <ActiveChip active={weaver.is_active} />
                                    </td>
                                    <td className={`${td} text-right`}>
                                        <div className="flex flex-wrap items-center justify-end gap-1">
                                            <Link href={`/admin/weavers/${weaver.id}/edit`} aria-label={`Edit ${weaver.display_name}`} title={`Edit ${weaver.display_name}`} className="icon-btn relative">
                                                <Icon name="edit" />
                                            </Link>
                                            <Link className="btn btn--tertiary btn--sm" href={`/admin/weavers/${weaver.id}/password`}>
                                                Set password<span className="sr-only"> for {weaver.display_name}</span>
                                            </Link>
                                            {weaver.is_active ? (
                                                <Link className="btn btn--tertiary btn--sm" href={`/admin/weavers/${weaver.id}/deactivate`}>
                                                    Deactivate…<span className="sr-only"> {weaver.display_name}</span>
                                                </Link>
                                            ) : (
                                                <StaffForm action={`/admin/weavers/${weaver.id}/reactivate`}>
                                                    <button type="submit" className="btn btn--secondary btn--sm">
                                                        Reactivate<span className="sr-only"> {weaver.display_name}</span>
                                                    </button>
                                                </StaffForm>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={6} className="px-3 py-2.5 text-ink-2">
                                    No weavers yet.{' '}
                                    <Link className="link" href="/admin/weavers/new">
                                        Add the first weaver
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
