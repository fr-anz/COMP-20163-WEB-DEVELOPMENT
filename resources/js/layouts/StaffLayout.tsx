import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEffect, useRef, type ReactNode } from 'react';
import Icon, { type IconName } from '@/components/Icon';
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
 * Staff shell (admin and weaver), v3 look: 232px sidebar from the 896px container
 * breakpoint (mark, wordmark, area tag, nav, Log out pinned), a scrolling
 * nav bar below it, and the page with its flash message.
 */
export default function StaffLayout({ title, activeNav, dialog, children, nav = ADMIN_NAV, tag = 'Admin', logoutAction = '/admin/logout', shellTitle = 'admin' }: Props) {
    const props = usePage().props as { flash?: Flash; adminEmail?: string; staffEmail?: string };
    const email = props.staffEmail ?? props.adminEmail ?? '';
    const dialogOpen = Boolean(dialog);
    const navRef = useRef<HTMLElement>(null);

    useEffect(() => {
        const bar = navRef.current;
        const current = bar?.querySelector<HTMLElement>('[aria-current="page"]');
        if (bar && current && bar.scrollWidth > bar.clientWidth) {
            bar.scrollLeft = current.offsetLeft - (bar.clientWidth - current.offsetWidth) / 2;
        }
    }, [activeNav]);

    return (
        <>
            <Head title={`${title} — Habi ${shellTitle}`} />
            <div inert={dialogOpen || undefined}>
                <a className="skip-link" href="#main-content">
                    Skip to main content
                </a>
                <div className="v3 v3-staff grid min-h-dvh bg-page @4xl:grid-cols-[232px_1fr]">
                    <nav ref={navRef} aria-label={tag} className="v3-staff__nav relative flex gap-1 overflow-x-auto border-b border-line p-2 @4xl:h-full @4xl:flex-col @4xl:border-r @4xl:border-b-0 @4xl:p-3">
                        <div className="v3-staff__brand">
                            <img src="/assets/img/v3/brand-mark.svg" width="28" height="28" alt="" />
                            <span>Habi</span>
                            <small>{tag}</small>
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
                    <main id="main-content" tabIndex={-1} className="v3-staff__main min-w-0 p-4 @3xl:p-6">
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
    const weaver = action.startsWith('/weaver');
    return (
        <>
            <Head title={`${title} — Habi ${shellTitle}`} />
            <a className="skip-link" href="#main-content">
                Skip to main content
            </a>
            <main id="main-content" tabIndex={-1} className="v3 v3-signin">
                <div className="v3-signin__card">
                    <div className="v3-signin__brand">
                        <img className="v3-signin__photo" src="/assets/img/v3/signin-panel.webp" alt="" width="576" height="856" />
                        <div className="v3-signin__copy">
                            <span className="v3-signin__rule" aria-hidden="true" />
                            <p className="v3-signin__overline">Artisan &amp; operations portal</p>
                            <p className="v3-signin__headline">Direct from the loom to every Filipino home.</p>
                            <p className="v3-signin__body">Customers shop through guest checkout, no account needed. Weavers and staff sign in here to manage listings, stock and earnings.</p>
                        </div>
                    </div>
                    <div className="v3-signin__panel">
                        <div className="v3-signin__form">
                            <Link href="/" className="v3-signin__home">
                                <img src="/assets/img/v3/brand-mark.svg" width="28" height="28" alt="" />
                                <span>Habi</span>
                                <span className="sr-only">: back to the storefront</span>
                            </Link>
                            <nav aria-label="Sign-in portals" className="v3-signin__tabs">
                                <Link href="/weaver/login" aria-current={weaver ? 'page' : undefined}>
                                    Weaver login
                                </Link>
                                <Link href="/admin/login" aria-current={weaver ? undefined : 'page'}>
                                    Admin / Staff
                                </Link>
                            </nav>
                            <h1 className="v3-signin__title">{weaver ? 'Welcome back, weaver' : title}</h1>
                            <p className="v3-signin__lead">{weaver ? 'Sign in to manage your woven bag listings, stock and earnings.' : `Sign in to the Habi ${tag.toLowerCase()} area.`}</p>
                            <StaffForm action={action} className="v3-signin__fields">
                                {message && <AlertBox>{message}</AlertBox>}
                                <FlashMessage flash={flash} />
                                <div>
                                    <label htmlFor="login-email" className="v3-signin__label">
                                        Email
                                        <span className="ml-1 text-error" aria-hidden="true">
                                            *
                                        </span>
                                    </label>
                                    <input
                                        id="login-email"
                                        name="email"
                                        type="email"
                                        className="input v3-signin__input"
                                        autoComplete="username"
                                        placeholder={weaver ? 'weaver@habi.ph' : 'name@habi.ph'}
                                        required
                                        aria-required="true"
                                        defaultValue={email}
                                        aria-invalid={message ? true : undefined}
                                        autoFocus={!email}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="login-password" className="v3-signin__label">
                                        Password
                                        <span className="ml-1 text-error" aria-hidden="true">
                                            *
                                        </span>
                                    </label>
                                    <PasswordInput id="login-password" name="password" autoComplete="current-password" invalid={Boolean(message)} autoFocus={Boolean(email)} />
                                </div>
                                <button type="submit" className="v3-signin__submit">
                                    <span>{weaver ? 'Sign in to the weaver portal' : 'Sign in'}</span>
                                    <Icon name="arrow-right" size={18} />
                                </button>
                            </StaffForm>
                            <p className="v3-signin__note">
                                <Icon name="info" size={16} className="mt-0.5 flex-none" />
                                <span>{note}</span>
                            </p>
                        </div>
                    </div>
                </div>
            </main>
        </>
    );
}
