import { Link, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Icon from '@/components/Icon';
import LanguageSwitch from '@/components/LanguageSwitch';
import PageHead from '@/components/PageHead';
import Wordmark from '@/components/Wordmark';
import CartDrawer from '@/components/cart/CartDrawer';
import Toasts from '@/components/cart/Toasts';
import { useT } from '@/lib/i18n';
import type { Meta, SharedProps } from '@/types';

export type NavKey = 'discover' | 'collection' | 'weavers' | 'journal';

const NAV: { key: NavKey; href: string; label: string }[] = [
    { key: 'discover', href: '/', label: 'nav.discover' },
    { key: 'collection', href: '/products', label: 'nav.collection' },
    { key: 'weavers', href: '/weavers', label: 'nav.weavers' },
    { key: 'journal', href: '/journal', label: 'nav.journal' },
];

type Props = {
    children: ReactNode;
    meta?: Meta;
    activeNav?: NavKey;
    /** Extra overlays rendered after the footer (for example the cart drawer). */
    overlays?: ReactNode;
};

/**
 * Habi storefront shell, matching the reference UI: 64px sticky header
 * (mark + wordmark, main nav, EN | FIL, search, bag with count), the mobile
 * menu as a native <dialog>, and the dark brown footer with the selvedge
 * strip. Anchors: #main-content.
 */
export default function StorefrontLayout({ children, meta, activeNav, overlays }: Props) {
    const { t, tn } = useT();
    const { appName, cart } = usePage<SharedProps>().props;
    const cartCount = cart?.count ?? 0;
    const drawer = useRef<HTMLDialogElement>(null);
    const drawerOpener = useRef<HTMLElement | null>(null);
    const menu = useRef<HTMLDialogElement>(null);
    const opener = useRef<HTMLButtonElement>(null);
    const [menuOpen, setMenuOpen] = useState(false);

    const openMenu = () => {
        menu.current?.showModal();
        setMenuOpen(true);
    };
    const closeMenu = () => {
        if (menu.current?.open) {
            menu.current.close();
        }
    };

    useEffect(() => {
        const dialog = menu.current;
        if (!dialog) {
            return;
        }
        const onClose = () => {
            setMenuOpen(false);
            // Never pull focus out of the cart drawer opened from the menu.
            if (!document.querySelector('dialog[open]')) {
                opener.current?.focus();
            }
        };
        dialog.addEventListener('close', onClose);
        return () => dialog.removeEventListener('close', onClose);
    }, []);

    // The bag control stays a /cart link; with <dialog> support it opens the
    // drawer instead (closing the mobile menu first), and focus returns to
    // the header bag when the drawer closes.
    const openDrawer = (event: React.MouseEvent<Element>) => {
        const dialog = drawer.current;
        if (!dialog || typeof dialog.showModal !== 'function') {
            return;
        }
        event.preventDefault();
        drawerOpener.current = event.currentTarget.closest('#mobile-menu')
            ? document.querySelector<HTMLElement>('header [data-cart-bag]')
            : (event.currentTarget as HTMLElement);
        closeMenu();
        dialog.showModal();
        dialog.querySelector<HTMLElement>('[data-cart-close]')?.focus();
    };
    const closeDrawer = () => {
        if (drawer.current?.open) {
            drawer.current.close();
        }
    };

    useEffect(() => {
        const dialog = drawer.current;
        if (!dialog) {
            return;
        }
        const onClose = () => {
            drawerOpener.current?.focus();
            drawerOpener.current = null;
        };
        dialog.addEventListener('close', onClose);
        return () => dialog.removeEventListener('close', onClose);
    }, []);

    const bagLabel = cartCount > 0 ? tn('shell.bag_count', cartCount) : t('shell.bag_empty');
    const bagTitle = cartCount > 0 ? tn('shell.bag_count', cartCount) : t('shell.bag');

    return (
        <>
            <PageHead meta={meta} />
            <a className="skip-link" href="#main-content">
                {t('shell.skip_link')}
            </a>

            <header className="sticky top-0 z-30 border-b border-line bg-page/95 backdrop-blur-sm">
                <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-2 px-4 @3xl:px-8">
                    <button
                        ref={opener}
                        type="button"
                        aria-label={t('shell.open_menu')}
                        title={t('shell.open_menu')}
                        aria-expanded={menuOpen}
                        aria-controls="mobile-menu"
                        onClick={openMenu}
                        className="icon-btn relative -ml-2 @3xl:hidden"
                    >
                        <Icon name="menu" />
                    </button>
                    <Link href="/" className="touch-target flex items-center gap-2 rounded-sm py-1">
                        <img src="/assets/img/reference/brand-mark.svg" width="26" height="26" alt="" />
                        <Wordmark size={26} label={appName} />
                    </Link>
                    <nav aria-label={t('shell.nav_main')} className="ml-8 hidden @3xl:block">
                        <ul className="flex gap-1">
                            {NAV.map((item) => {
                                const active = activeNav === item.key;
                                return (
                                    <li key={item.key}>
                                        <Link
                                            href={item.href}
                                            className={`relative flex h-11 items-center px-3 text-[15px] font-medium ${active ? 'text-ink' : 'text-ink-2 hover:text-ink'}`}
                                            aria-current={active ? 'page' : undefined}
                                        >
                                            {t(item.label)}
                                            {active && <span className="absolute inset-x-3 bottom-1.5 h-[3px] bg-action" aria-hidden="true" />}
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>
                    <div className="ml-auto flex items-center gap-1">
                        <div className="hidden @3xl:block">
                            <LanguageSwitch />
                        </div>
                        <Link href="/products#collection-search" aria-label={t('shell.search')} title={t('shell.search')} className="icon-btn relative">
                            <Icon name="search" />
                        </Link>
                        <Link href="/cart" data-cart-bag className="icon-btn relative" aria-label={bagLabel} title={bagTitle} onClick={openDrawer}>
                            <Icon name="bag" />
                            <span
                                className="absolute top-1 right-1 grid h-[18px] min-w-[18px] place-items-center rounded-sm bg-action px-1 text-[11px] font-bold text-on-action"
                                hidden={cartCount === 0}
                            >
                                {cartCount}
                            </span>
                        </Link>
                    </div>
                </div>
            </header>

            <dialog
                ref={menu}
                id="mobile-menu"
                aria-labelledby="mobile-menu-title"
                className="anim-fade flex w-full max-w-[400px] flex-col bg-surface shadow-overlay"
                onClick={(event) => {
                    const target = event.target as HTMLElement;
                    if (target === menu.current || target.closest('a[href]')) {
                        closeMenu();
                    }
                }}
            >
                <div className="flex items-center justify-between border-b border-line py-3 pr-3 pl-5">
                    <h2 id="mobile-menu-title" className="text-h3 font-semibold">
                        {t('shell.menu')}
                    </h2>
                    <button type="button" aria-label={t('shell.close')} title={t('shell.close')} onClick={closeMenu} className="icon-btn relative">
                        <Icon name="close" />
                    </button>
                </div>
                <div className="flex-1 overflow-auto">
                    <nav aria-label={t('shell.nav_mobile')}>
                        <ul className="p-2">
                            {NAV.map((item) => (
                                <li key={item.key}>
                                    <Link
                                        href={item.href}
                                        className="flex h-14 w-full items-center justify-between rounded-control px-3 text-left font-display text-h3 font-semibold hover:bg-inset"
                                    >
                                        {t(item.label)}
                                        <Icon name="chevron-right" />
                                    </Link>
                                </li>
                            ))}
                            <li className="mt-2 border-t border-line pt-2">
                                <Link href="/cart" data-cart-bag className="flex h-12 w-full items-center gap-3 rounded-control px-3 text-left font-medium hover:bg-inset" onClick={openDrawer}>
                                    <Icon name="bag" /> {t('shell.your_bag')}
                                    {cartCount > 0 && <span className="sr-only">, {tn('shell.items', cartCount)}</span>}
                                </Link>
                            </li>
                        </ul>
                        <div className="mx-5 mt-4">
                            <LanguageSwitch />
                        </div>
                        <div className="mx-5 mt-6 h-24 overflow-hidden rounded-panel" aria-hidden="true">
                            <img src="/assets/img/reference/hero-band.svg" alt="" className="block h-full w-full" />
                        </div>
                    </nav>
                </div>
            </dialog>

            <main id="main-content" className="anim-fade" tabIndex={-1}>
                {children}
            </main>

            <footer className="bg-brown-900 text-inverse">
                <div className="h-2.5" aria-hidden="true">
                    <img src="/assets/img/reference/footer-selvedge.svg" alt="" className="block h-full w-full" />
                </div>
                <div className="mx-auto flex max-w-[1280px] flex-wrap items-end justify-between gap-8 px-4 py-12 @3xl:px-8">
                    <Wordmark size={34} inverse label={appName} />
                    <nav aria-label={t('shell.nav_footer')}>
                        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-small">
                            <li>
                                <Link href="/#craft" className="touch-link inline-block py-1.5 underline-offset-4 hover:underline">
                                    {t('footer.weave')}
                                </Link>
                            </li>
                            <li>
                                <Link href="/products" className="touch-link inline-block py-1.5 underline-offset-4 hover:underline">
                                    {t('nav.collection')}
                                </Link>
                            </li>
                            <li>
                                <Link href="/cart" className="touch-link inline-block py-1.5 underline-offset-4 hover:underline">
                                    {t('shell.your_bag')}
                                </Link>
                            </li>
                            <li>
                                <Link href="/track" className="touch-link inline-block py-1.5 underline-offset-4 hover:underline">
                                    {t('footer.track')}
                                </Link>
                            </li>
                            <li>
                                <Link href="/weavers" className="touch-link inline-block py-1.5 underline-offset-4 hover:underline">
                                    {t('nav.weavers')}
                                </Link>
                            </li>
                            <li>
                                <Link href="/journal" className="touch-link inline-block py-1.5 underline-offset-4 hover:underline">
                                    {t('nav.journal')}
                                </Link>
                            </li>
                        </ul>
                    </nav>
                    <LanguageSwitch />
                </div>
            </footer>

            {cart && <CartDrawer ref={drawer} cart={cart} onClose={closeDrawer} />}
            <Toasts />
            {overlays}
        </>
    );
}
