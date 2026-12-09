import { Head, Link, router, usePage } from '@inertiajs/react';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import Icon, { type IconName } from '@/components/Icon';
import { AlertBox, FlashMessage, PasswordInput, StaffForm, type Flash } from '@/components/admin/ui';

/** `group` starts a labelled section in the sidebar. */
export type NavItem = { key: string; href: string; label: string; icon: IconName; group?: string };

export const ADMIN_NAV: NavItem[] = [
    { key: 'dashboard', href: '/admin', label: 'Dashboard', icon: 'grid' },
    { key: 'orders', href: '/admin/orders', label: 'Orders', icon: 'orders', group: 'Sales' },
    { key: 'customers', href: '/admin/customers', label: 'Customers', icon: 'users' },
    { key: 'products', href: '/admin/products', label: 'Products', icon: 'bag', group: 'Catalog' },
    { key: 'inventory', href: '/admin/inventory', label: 'Inventory', icon: 'box' },
    { key: 'audit', href: '/admin/audit', label: 'Stock audit', icon: 'history' },
    { key: 'categories', href: '/admin/categories', label: 'Categories', icon: 'tag' },
    { key: 'weavers', href: '/admin/weavers', label: 'Weavers', icon: 'thread', group: 'Content' },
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

type NavProps = Required<Pick<Props, 'nav' | 'tag' | 'logoutAction'>> & { activeNav?: string; email: string; onClose?: () => void };

/** Mark and wordmark; grouped links; then the shop link, signed-in account and Log out. */
function StaffNav({ nav, tag, logoutAction, activeNav, email, onClose }: NavProps) {
    return (
        <nav aria-label={tag} className="v3-staff__nav">
            <div className="v3-staff__brand">
                <img src="/assets/img/v3/brand-mark.svg" width="28" height="28" alt="" />
                <span>Habi</span>
                {onClose && (
                    <button type="button" aria-label="Close menu" title="Close menu" onClick={onClose} className="v3-icon-btn ml-auto -mr-2">
                        <Icon name="close" />
                    </button>
                )}
            </div>
            {nav.map((item) => (
                <Fragment key={item.key}>
                    {item.group && (
                        <p className="v3-staff__group" aria-hidden="true">
                            {item.group}
                        </p>
                    )}
                    <Link href={item.href} aria-current={activeNav === item.key ? 'page' : undefined} className="v3-staff__link touch-target">
                        <Icon name={item.icon} size={18} />
                        {item.label}
                    </Link>
                </Fragment>
            ))}
            <div className="v3-staff__foot">
                <a href="/" target="_blank" rel="noopener" className="v3-staff__link v3-staff__link--quiet touch-target">
                    <Icon name="external" size={18} />
                    View shop<span className="sr-only"> (opens in a new tab)</span>
                </a>
                {email && (
                    <p className="v3-staff__account">
                        <span className="v3-staff__avatar" aria-hidden="true">
                            {email.charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0">
                            <span className="v3-staff__account-label">Signed in as</span>
                            <span className="v3-staff__account-email" title={email}>
                                {email}
                            </span>
                        </span>
                    </p>
                )}
                <form
                    method="post"
                    action={logoutAction}
                    className="flex flex-none"
                    onSubmit={(event) => {
                        event.preventDefault();
                        router.post(logoutAction);
                    }}
                >
                    <button type="submit" className="v3-staff__link v3-staff__link--quiet touch-target w-full">
                        <Icon name="logout" size={18} /> Log out<span className="sr-only"> {email}</span>
                    </button>
                </form>
            </div>
        </nav>
    );
}

/**
 * Staff shell (admin and weaver), v3 look: from the 896px container breakpoint a sticky
 * 240px sidebar; below it a top bar (menu button and brand) whose button opens the same nav as a drawer
 * (a native <dialog>, like the storefront menu). Then the page with its flash message.
 */
export default function StaffLayout({ title, activeNav, dialog, children, nav = ADMIN_NAV, tag = 'Admin', logoutAction = '/admin/logout', shellTitle = 'admin' }: Props) {
    const props = usePage().props as { flash?: Flash; adminEmail?: string; staffEmail?: string };
    const email = props.staffEmail ?? props.adminEmail ?? '';
    const dialogOpen = Boolean(dialog);
    const menu = useRef<HTMLDialogElement>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const navProps = { nav, tag, logoutAction, activeNav, email };
    const closeMenu = () => menu.current?.close();

    useEffect(() => {
        const dialog = menu.current;
        const onClose = () => setMenuOpen(false);
        dialog?.addEventListener('close', onClose);
        return () => dialog?.removeEventListener('close', onClose);
    }, []);

    return (
        <>
            <Head title={`${title} - Habi ${shellTitle}`} />
            <div inert={dialogOpen || undefined}>
                <a className="skip-link" href="#main-content">
                    Skip to main content
                </a>
                <div className="v3 v3-staff grid min-h-dvh bg-page">
                    <header className="v3-staff__bar">
                        <button
                            type="button"
                            aria-label="Open menu"
                            title="Open menu"
                            aria-expanded={menuOpen}
                            aria-controls="staff-menu"
                            onClick={() => {
                                menu.current?.showModal();
                                setMenuOpen(true);
                            }}
                            className="v3-icon-btn -ml-1"
                        >
                            <Icon name="menu" />
                        </button>
                        <div className="v3-staff__brand">
                            <img src="/assets/img/v3/brand-mark.svg" width="28" height="28" alt="" />
                            <span>Habi</span>
                        </div>
                    </header>
                    <div className="v3-staff__side">
                        <StaffNav {...navProps} />
                    </div>
                    <main id="main-content" tabIndex={-1} className="v3-staff__main min-w-0 p-4 @3xl:p-6">
                        {!dialogOpen && <FlashMessage flash={props.flash ?? null} />}
                        <div className="anim-fade">{children}</div>
                    </main>
                </div>
                <dialog
                    ref={menu}
                    id="staff-menu"
                    aria-label={`${tag} menu`}
                    className="v3 shadow-overlay"
                    onClick={(event) => {
                        const target = event.target as HTMLElement;
                        if (target === menu.current || target.closest('a[href]')) {
                            closeMenu();
                        }
                    }}
                >
                    <StaffNav {...navProps} onClose={closeMenu} />
                </dialog>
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
            <Head title={`${title} - Habi ${shellTitle}`} />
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
