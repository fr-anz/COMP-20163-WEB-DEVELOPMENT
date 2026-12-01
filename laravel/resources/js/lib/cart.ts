import { router } from '@inertiajs/react';

/** Adds a bag to the cart (R7); the server answers with the updated page and a message. */
export function addToBag(productId: number, quantity: number): void {
    router.post('/cart/add', { product_id: productId, quantity }, { preserveScroll: true, preserveState: true });
}
