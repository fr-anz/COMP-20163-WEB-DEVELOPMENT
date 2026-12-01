import { Head, Link, router, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import Icon, { type IconName } from '@/components/Icon';
import Wordmark from '@/components/Wordmark';
import { AlertBox, FlashMessage, PasswordInput, StaffForm, type Flash } from '@/components/admin/ui';

export type NavItem = { key: string; href: string; label: string; icon: IconName };

export const ADMIN_NAV: NavItem[] = [
    { key: 'dashboard', href: '/admin', label: 'Dashboard', icon: 'grid' },
    { key: 'products', href: '/admin/products', label: 'Products', icon: 'bag' },
    { key: 'inventory', href: '/admin/inventory', label: 'Inventory', icon: 'box' },
    { key: 'orders', href: '/admin/orders', label: 'Orders', icon: 'orders' },
    { key: 'audit', href: '/admin/audit', label: 'Stock audit', icon: 'history' },
    { key: 'weavers', href: '/admin/weavers', label: 'Weavers', icon: 'thread' },
    { key: 'categories', href: '/admin/categories', label: 'Categories', icon: 'filter' },
    { key: 'customers', href: '/admin/customers', label: 'Customers', icon: 'search' },
    { key: 'journal', href: '/admin/journal', label: 'Journal', icon: 'edit' },
];

type Props = {
    title: string;
    activeNav?: string;
    /** While a dialog is open the page behind it is inert and shows no flash. */
    dialog?: ReactNode;
    children: ReactNode;
    nav?: NavItem[];
    tag?: string;
    logoutAction?: string;
    shellTitle?: string;
};

/**
 * Staff shell (admin and weaver): 232px sidebar from the 896px container
 * breakpoint (mark, wordmark, area tag, nav, Log out pinned), a scrolling
 * nav bar below it, and the page with its flash message.
 */
export default function StaffLayout({ title, activeNav, dialog, children, nav = ADMIN_NAV, tag = 'Admin', logoutAction = '/admin/logout', shellTitle = 'admin' }: Props) {
    const props = usePage().props as { flash?: Flash; adminEmail?: string; staffEmail?: string };
    const email = props.staffEmail ?? props.adminEmail ?? '';
    const dialogOpen = Boolean(dialog);

    return (
        <>
            <Head title={`${title} — Habi ${shellTitle}`} />
            <div inert={dialogOpen || undefined}>
                <a className="skip-link" href="#main-content">
                    Skip to main content
                </a>
                <div className="grid min-h-dvh bg-page @4xl:grid-cols-[232px_1fr]">
                    <nav aria-label={tag} className="relative flex gap-1 bg-surface overflow-x-auto border-b border-line p-2 @4xl:h-full @4xl:flex-col @4xl:border-r @4xl:border-b-0 @4xl:p-3">
                        <div className="items-center gap-2 px-2 pt-1 pb-4 hidden @4xl:flex">
                            <img src="/assets/img/reference/brand-mark.svg" width="22" height="22" alt="" />
                            <Wordmark size={22} label="Habi" />
                            <span className="ml-1 rounded-sm bg-inset px-1.5 py-0.5 text-caption font-semibold text-ink-2">{tag}</span>
                        </div>
                        {nav.map((item) => {
                            const active = activeNav === item.key;
                            return (
                                <Link
                                    key={item.key}
                                    href={item.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={`touch-target flex h-10 flex-none items-center gap-2.5 rounded-control px-3 text-small font-medium whitespace-nowrap ${active ? 'bg-ink text-inverse' : 'text-ink hover:bg-inset'}`}
                                >
                                    <Icon name={item.icon} size={18} />
                                    {item.label}
                                </Link>
                            );
                        })}
                        <form
                            method="post"
                            action={logoutAction}
                            className="flex flex-none @4xl:mt-auto"
                            onSubmit={(event) => {
                                event.preventDefault();
                                router.post(logoutAction);
                            }}
                        >
                            <button
                                type="submit"
                                className="touch-target flex h-10 w-full flex-none items-center gap-2.5 rounded-control px-3 text-small font-medium whitespace-nowrap text-ink-2 hover:bg-inset"
                            >
                                <Icon name="logout" size={18} /> Log out<span className="sr-only"> {email}</span>
                            </button>
                        </form>
                    </nav>
                    <main id="main-content" tabIndex={-1} className="min-w-0 p-4 @3xl:p-6">
                        {!dialogOpen && <FlashMessage flash={props.flash ?? null} />}
                        <div className="anim-fade">{children}</div>
                    </main>
                </div>
            </div>
            {dialog}
        </>
    );
}

/** Sign-in card shared by the admin and weaver areas. */
export function StaffLogin({ tag, action, email, message, flash, title = 'Sign in', shellTitle = 'admin', note }: { tag: string; action: string; email: string; message: string | null; flash: Flash; title?: string; shellTitle?: string; note: string }) {
    return (
        <>
            <Head title={`${title} — Habi ${shellTitle}`} />
            <a className="skip-link" href="#main-content">
                Skip to main content
            </a>
            <main id="main-content" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center px-4 py-10">
                <div className="rounded-panel border border-line bg-surface">
                    <div className="border-b border-line px-5 py-4">
                        <div className="flex items-center gap-2">
                            <img src="/assets/img/reference/brand-mark.svg" width="22" height="22" alt="" />
                            <Wordmark size={22} label="Habi" />
                            <span className="ml-1 rounded-sm bg-inset px-1.5 py-0.5 text-caption font-semibold text-ink-2">{tag}</span>
                        </div>
                        <h1 className="mt-4 text-h2 font-semibold">{title}</h1>
                    </div>
                    <StaffForm action={action} className="grid gap-4 px-5 py-4">
                        {message && <AlertBox>{message}</AlertBox>}
                        <FlashMessage flash={flash} />
                        <div>
                            <label htmlFor="login-email" className="field-label">
                                Email
                                <span className="ml-1 text-error" aria-hidden="true">
                                    *
                                </span>
                            </label>
                            <input
                                id="login-email"
                                name="email"
                                type="email"
                                className="input"
                                autoComplete="username"
                                required
                                aria-required="true"
                                defaultValue={email}
                                aria-invalid={message ? true : undefined}
                                autoFocus={!email}
                            />
                        </div>
                        <div>
                            <label htmlFor="login-password" className="field-label">
                                Password
                                <span className="ml-1 text-error" aria-hidden="true">
                                    *
                                </span>
                            </label>
                            <PasswordInput id="login-password" name="password" autoComplete="current-password" invalid={Boolean(message)} autoFocus={Boolean(email)} />
                        </div>
                        <button type="submit" className="btn btn--primary w-full">
                            Sign in
                        </button>
                    </StaffForm>
                    <div className="border-t border-line bg-page px-5 py-3">
                        <p className="flex items-start gap-2 text-caption text-ink-2">
                            <Icon name="info" size={16} className="mt-0.5 flex-none" />
                            <span>{note}</span>
                        </p>
                    </div>
                </div>
                <a href="/" className="btn btn--tertiary btn--sm mt-4 self-start">
                    <Icon name="arrow-left" size={18} />
                    <span>Back to the storefront</span>
                </a>
            </main>
        </>
    );
}
