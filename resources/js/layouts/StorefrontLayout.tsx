import { Link, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Icon from '@/components/Icon';
import LanguageSwitch from '@/components/LanguageSwitch';
import PageHead from '@/components/PageHead';
import CartDrawer from '@/components/cart/CartDrawer';
import ChatWidget from '@/components/chat/ChatWidget';
import Toasts from '@/components/cart/Toasts';
import { useT } from '@/lib/i18n';
import type { Meta, SharedProps } from '@/types';

export type NavKey = 'discover' | 'collection' | 'weavers' | 'journal' | 'track';

const NAV: { key: NavKey; href: string; label: string }[] = [
    { key: 'discover', href: '/', label: 'nav.discover' },
    { key: 'weavers', href: '/weavers', label: 'nav.meet_weavers' },
    { key: 'collection', href: '/products', label: 'nav.collection' },
    { key: 'journal', href: '/journal', label: 'nav.heritage_journal' },
    { key: 'track', href: '/track', label: 'nav.track' },
];

type Props = {
    children: ReactNode;
    meta?: Meta;
    activeNav?: NavKey;
    /** Extra overlays rendered after the footer (for example the cart drawer). */
    overlays?: ReactNode;
    /**
     * Enclosed checkout: the header keeps only the brand, "Secure checkout" and the language
     * switch; no store navigation, bag, chat or woven footer to pull the shopper away mid-order.
     */
    checkout?: boolean;
};

/**
 * Habi storefront shell (Figma HABI v3): white sticky header with the mark,
 * HABI wordmark, five links, EN | FIL, search and bag; the mobile menu as a
 * native <dialog>; and the woven footer band with the logo plaque.
 * Anchors: #main-content.
 */
export default function StorefrontLayout({ children, meta, activeNav, overlays, checkout = false }: Props) {
    const { t, tn } = useT();
    const {
        url,
        props: { appName, cart, chatEnabled },
    } = usePage<SharedProps>();
    const onCartPage = url.split('?')[0] === '/cart';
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
        if (onCartPage) {
            event.preventDefault();
            closeMenu();
            return;
        }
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

    // The header count pops once when the bag grows (feedback that the add landed), never
    // on page load or when lines are removed.
    const lastCount = useRef(cartCount);
    const [bumped, setBumped] = useState(false);
    useEffect(() => {
        if (cartCount > lastCount.current) {
            setBumped(true);
        }
        lastCount.current = cartCount;
    }, [cartCount]);

    const bagLabel = cartCount > 0 ? tn('shell.bag_count', cartCount) : t('shell.bag_empty');
    const bagTitle = cartCount > 0 ? tn('shell.bag_count', cartCount) : t('shell.bag');

    return (
        <>
            <PageHead meta={meta} />
            <a className="skip-link" href="#main-content">
                {t('shell.skip_link')}
            </a>

            {checkout ? (
                <header className="v3 v3-header v3-header--bar v3-header--checkout">
                    <div className="v3-header__bar">
                        <Link prefetch href="/" className="v3-brand" aria-label={appName}>
                            <img className="v3-brand__mark" src="/assets/img/v3/brand-mark.svg" width="38" height="38" alt="" />
                            <span className="v3-brand__name" aria-hidden="true">
                                {appName}
                            </span>
                        </Link>
                        <div className="v3-header__tools">
                            <span className="hx-secure">
                                <Icon name="lock" size={16} />
                                <span>{t('checkout.secure')}</span>
                            </span>
                            <LanguageSwitch />
                        </div>
                    </div>
                </header>
            ) : (
            <header className={`v3 v3-header${activeNav === 'discover' ? '' : ' v3-header--bar'}`}>
                <div className="v3-header__bar">
                    <button
                        ref={opener}
                        type="button"
                        aria-label={t('shell.open_menu')}
                        title={t('shell.open_menu')}
                        aria-expanded={menuOpen}
                        aria-controls="mobile-menu"
                        onClick={openMenu}
                        className="v3-icon-btn v3-menu-btn -ml-2"
                    >
                        <Icon name="menu" />
                    </button>
                    <Link prefetch href="/" className="v3-brand" aria-label={appName}>
                        <img className="v3-brand__mark" src="/assets/img/v3/brand-mark.svg" width="38" height="38" alt="" />
                        <span className="v3-brand__name" aria-hidden="true">
                            {appName}
                        </span>
                    </Link>
                    <nav aria-label={t('shell.nav_main')} className="v3-nav">
                        <ul>
                            {NAV.map((item) => (
                                <li key={item.key}>
                                    <Link prefetch href={item.href} aria-current={activeNav === item.key ? 'page' : undefined}>
                                        {t(item.label)}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                    <div className="v3-header__tools">
                        <LanguageSwitch />
                        <Link prefetch href="/products#collection-search" aria-label={t('shell.search')} title={t('shell.search')} className="v3-icon-btn">
                            <Icon name="search" size={24} />
                        </Link>
                        <Link
                            href="/cart"
                            data-cart-bag
                            className="v3-icon-btn"
                            aria-label={bagLabel}
                            title={bagTitle}
                            aria-current={onCartPage ? 'page' : undefined}
                            onClick={openDrawer}
                        >
                            <Icon name="bag" size={24} />
                            <span className={`v3-bag-count${bumped ? ' is-bumped' : ''}`} hidden={cartCount === 0} onAnimationEnd={() => setBumped(false)}>
                                {cartCount}
                            </span>
                        </Link>
                    </div>
                </div>
            </header>
            )}

            {!checkout && (
            <dialog
                ref={menu}
                id="mobile-menu"
                aria-labelledby="mobile-menu-title"
                className="v3 v3-menu flex flex-col shadow-overlay"
                onClick={(event) => {
                    const target = event.target as HTMLElement;
                    if (target === menu.current || target.closest('a[href]')) {
                        closeMenu();
                    }
                }}
            >
                <div className="v3-menu__head">
                    <h2 id="mobile-menu-title" className="text-h3 font-semibold">
                        {t('shell.menu')}
                    </h2>
                    <button type="button" aria-label={t('shell.close')} title={t('shell.close')} onClick={closeMenu} className="v3-icon-btn">
                        <Icon name="close" />
                    </button>
                </div>
                <div className="flex-1 overflow-auto">
                    <nav aria-label={t('shell.nav_mobile')}>
                        <ul>
                            {NAV.map((item) => (
                                <li key={item.key}>
                                    <Link prefetch href={item.href} aria-current={activeNav === item.key ? 'page' : undefined}>
                                        {t(item.label)}
                                    </Link>
                                </li>
                            ))}
                            <li>
                                <Link href="/cart" data-cart-bag aria-current={onCartPage ? 'page' : undefined} onClick={openDrawer}>
                                    {t('shell.your_bag')}
                                    {cartCount > 0 && <span className="sr-only">, {tn('shell.items', cartCount)}</span>}
                                </Link>
                            </li>
                        </ul>
                        <div className="mx-5 mt-4">
                            <LanguageSwitch />
                        </div>
                    </nav>
                </div>
            </dialog>
            )}

            <main id="main-content" className="anim-fade" tabIndex={-1}>
                {children}
            </main>

            {!checkout && (
            <footer className="v3 v3-footer">
                <img className="v3-footer__weave" src="/assets/img/v3/footer-weave-band.webp" alt="" aria-hidden="true" loading="lazy" decoding="async" />
                <Link prefetch href="/" className="v3-footer__plaque" aria-label={appName}>
                    <img src="/assets/img/v3/brand-mark-lg.svg" width="70" height="70" alt="" />
                    <span aria-hidden="true">{appName}</span>
                </Link>
            </footer>
            )}

            {cart && !checkout && <CartDrawer ref={drawer} cart={cart} onClose={closeDrawer} />}
            <Toasts />
            {chatEnabled && !checkout && <ChatWidget />}
            {overlays}
        </>
    );
}
