import { router } from '@inertiajs/react';
import { useSyncExternalStore } from 'react';

/*
 * Cart changes (R7–R9), as cart.js did: strictly one at a time — every cart
 * control is disabled while a change is in flight — and a lost response is
 * NEVER replayed: the bag is re-read and the shopper is told the outcome is
 * unknown. The server answers each change with the updated page and a toast.
 */

let busy = false;
const listeners = new Set<() => void>();

function setBusy(value: boolean) {
    busy = value;
    listeners.forEach((listener) => listener());
}

/** True while a cart change is being sent; cart controls disable themselves. */
export function useCartBusy(): boolean {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => busy,
        () => false,
    );
}

export type LocalToast = { key: 'unconfirmed' | 'unconfirmed_offline' };

function localToast(detail: LocalToast) {
    window.dispatchEvent(new CustomEvent<LocalToast>('habi:toast', { detail }));
}

function mutate(url: string, data: Record<string, number>): void {
    if (busy) {
        return;
    }
    setBusy(true);
    router.post(url, data, {
        preserveScroll: true,
        preserveState: true,
        onNetworkError: () => {
            router.reload({
                only: ['cart'],
                onSuccess: () => localToast({ key: 'unconfirmed' }),
                onNetworkError: () => {
                    localToast({ key: 'unconfirmed_offline' });
                    return false;
                },
            });
            return false;
        },
        onFinish: () => setBusy(false),
    });
}

export function addToBag(productId: number, quantity: number): void {
    mutate('/cart/add', { product_id: productId, quantity });
}

export function updateLine(productId: number, quantity: number): void {
    mutate('/cart/update', { product_id: productId, quantity });
}

export function removeLine(productId: number): void {
    mutate('/cart/remove', { product_id: productId });
}

/** Shipping rates (R12) and the free-shipping threshold, as the server's ShippingService. */
export const RATES: Record<string, number> = { metro_manila: 12000, luzon: 18000, visayas: 22000, mindanao: 25000 };
export const FREE_ABOVE = 500000;
export const LOWEST_RATE = RATES.metro_manila;
