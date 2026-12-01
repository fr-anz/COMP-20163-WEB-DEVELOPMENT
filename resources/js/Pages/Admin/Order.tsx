import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { PaymentChip, paymentLabel, StatusChip, statusLabel } from '@/components/admin/chips';
import { Dialog, Field, money, StaffForm, Th, type Errors } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Item = { name_snapshot: string; price_centavos: number; qty: number; line_total_centavos: number };
type Order = {
    order_number: string;
    status: string;
    payment_status: string;
    payment_method: string;
    payment_brand: string | null;
    payment_last4: string | null;
    created_at: string;
    updated_at: string;
    subtotal_centavos: number;
    shipping_fee_centavos: number;
    total_centavos: number;
    shipping_region: string;
    rejection_reason: string | null;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    shipping_address1: string;
    shipping_address2: string;
    shipping_city: string;
    shipping_postal_code: string;
    items: Item[];
};
type Event = { field: string; old_value: string | null; new_value: string; created_at: string; actor_role: string; actor_email: string | null; note: string | null };
type Proof = { sender_reference: string; uploaded_at: string; reviewed_at: string | null; review_note: string | null } | null;
type Actions = { confirm: boolean; reject: boolean; next: string | null; cancel: boolean; review_payment: boolean; cod_paid: boolean };

type Props = {
    order: Order;
    groups: { weaver: string; items: Item[]; subtotal: number }[];
    events: Event[];
    proof: Proof;
    actions: Actions;
    expected: string;
    customer_key: string;
    dialog: 'reject' | 'cancel' | 'refuse' | null;
    reason: string;
    errors: Errors;
    max_reason: number;
    regions: Record<string, string>;
};

/** One transition button: posts the state token so a stale page cannot act twice. */
function Action({ href, label, expected, fields = {}, style = 'btn--primary' }: { href: string; label: string; expected: string; fields?: Record<string, string>; style?: string }) {
    return (
        <StaffForm action={href}>
            <input type="hidden" name="expected" value={expected} />
            {Object.entries(fields).map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value} />
            ))}
            <button type="submit" className={`btn ${style} btn--sm`}>
                {label}
            </button>
        </StaffForm>
    );
}

/** Order detail (R22, PRD 2.0): items by weaver, history, fulfilment and payment transitions. */
export default function OrderDetail({ order, groups, events, proof, actions, expected, customer_key, dialog, reason, errors, max_reason, regions }: Props) {
    const detail = `/admin/orders/${encodeURIComponent(order.order_number)}`;
    const region = regions[order.shipping_region] ?? order.shipping_region;
    const units = order.items.reduce((sum, item) => sum + item.qty, 0);
    const restock = `${units}${units === 1 ? ' unit goes' : ' units go'} back into stock and each change is recorded in the stock audit. This cannot be undone.`;
    const copy = {
        reject: { title: `Reject order ${order.order_number}?`, action: `${detail}/reject`, button: 'Reject order', keep: 'Keep order', label: 'Reason for rejecting', hint: 'The customer sees this reason when tracking the order.', description: restock },
        cancel: { title: `Cancel order ${order.order_number}?`, action: `${detail}/cancel`, button: 'Cancel order', keep: 'Keep order', label: 'Reason for cancelling', hint: 'Kept in the order history.', description: restock },
        refuse: {
            title: `Refuse payment for ${order.order_number}?`,
            action: `${detail}/payment`,
            button: 'Refuse payment',
            keep: 'Back',
            label: 'Reason for refusing',
            hint: 'Kept in the order history. Reject the order afterwards if it will not be paid.',
            description: 'The payment is marked rejected and the order cannot be confirmed.',
        },
    };
    const label = (field: string, value: string) => (field === 'status' ? statusLabel(value) : paymentLabel(value));
    const box = 'rounded-control border border-line bg-surface p-4';

    const modal =
        dialog &&
        (() => {
            const c = copy[dialog];
            return (
                <Dialog
                    id={`${dialog}-dialog`}
                    title={c.title}
                    description={c.description}
                    closeHref={detail}
                    form={{ action: c.action }}
                    footer={
                        <>
                            <Link className="btn btn--secondary" href={detail}>
                                <span>{c.keep}</span>
                            </Link>
                            <button type="submit" className="btn btn--destructive">
                                <span>{c.button}</span>
                            </button>
                        </>
                    }
                >
                    <input type="hidden" name="expected" value={expected} />
                    {dialog === 'refuse' && <input type="hidden" name="action" value="refuse" />}
                    <Field name="reason" label={c.label} value={reason} errors={errors} required textarea rows={3} maxLength={max_reason} hint={c.hint} />
                </Dialog>
            );
        })();

    return (
        <StaffLayout title={`Order ${order.order_number}`} activeNav="orders" dialog={modal}>
            <Link href="/admin/orders" className="btn btn--tertiary btn--sm">
                <Icon name="arrow-left" size={18} />
                <span>All orders</span>
            </Link>
            <div className="mt-2 mb-4">
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-h2 font-semibold">
                        Order <span className="font-mono">{order.order_number}</span>
                    </h1>
                    <StatusChip status={order.status} />
                    <PaymentChip status={order.payment_status} />
                </div>
                <p className="mt-1 text-small text-ink-2">
                    Placed {order.created_at.slice(0, 16)} UTC · last updated {order.updated_at.slice(0, 16)} UTC
                </p>
            </div>

            <div className="grid gap-6 @5xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <div className="grid h-fit min-w-0 gap-6">
                    <section aria-labelledby="items-h" className="min-w-0">
                        <h2 id="items-h" className="mb-2 text-body font-semibold">
                            Items
                        </h2>
                        <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                            <table className="w-full min-w-[420px] text-left text-small">
                                <caption className="sr-only">Items in order {order.order_number}, grouped by weaver</caption>
                                <thead>
                                    <tr>
                                        <Th>Product</Th>
                                        {['Price', 'Qty', 'Line total'].map((heading) => (
                                            <th key={heading} scope="col" className="border-b border-line bg-page px-3 py-2.5 text-caption font-semibold tracking-wide text-ink-2 uppercase text-right">
                                                {heading}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                {groups.map((group, index) => (
                                    <tbody key={index}>
                                        <tr>
                                            <th scope="rowgroup" colSpan={3} className="border-b border-line bg-inset px-3 py-2 text-left text-small font-semibold">
                                                <Icon name="thread" size={16} className="mr-1.5 inline align-[-3px]" />
                                                {group.weaver || 'No weaver recorded'}
                                            </th>
                                            <td className="border-b border-line bg-inset px-3 py-2 text-right text-caption text-ink-2 tabular-nums">{money(group.subtotal)}</td>
                                        </tr>
                                        {group.items.map((item, i) => (
                                            <tr key={i}>
                                                <td className="border-b border-line px-3 py-2.5 align-middle font-semibold">{item.name_snapshot}</td>
                                                <td className="border-b border-line px-3 py-2.5 align-middle text-right tabular-nums">{money(item.price_centavos)}</td>
                                                <td className="border-b border-line px-3 py-2.5 align-middle text-right tabular-nums">{item.qty}</td>
                                                <td className="border-b border-line px-3 py-2.5 align-middle text-right tabular-nums">{money(item.line_total_centavos)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                ))}
                                <tfoot className="tabular-nums">
                                    <tr>
                                        <th scope="row" colSpan={3} className="px-3 pt-3 text-right font-medium text-ink-2">
                                            Subtotal
                                        </th>
                                        <td className="px-3 pt-3 text-right">{money(order.subtotal_centavos)}</td>
                                    </tr>
                                    <tr>
                                        <th scope="row" colSpan={3} className="px-3 pt-1 text-right font-medium text-ink-2">
                                            Shipping ({region})
                                        </th>
                                        <td className="px-3 pt-1 text-right">{order.shipping_fee_centavos === 0 ? 'Free' : money(order.shipping_fee_centavos)}</td>
                                    </tr>
                                    <tr>
                                        <th scope="row" colSpan={3} className="px-3 pt-1 pb-3 text-right font-semibold">
                                            Total
                                        </th>
                                        <td className="px-3 pt-1 pb-3 text-right font-semibold">{money(order.total_centavos)}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </section>

                    <section aria-labelledby="history-h" className="min-w-0">
                        <h2 id="history-h" className="mb-2 text-body font-semibold">
                            History
                        </h2>
                        <ol className="divide-y divide-line rounded-control border border-line bg-surface">
                            {events.length > 0 ? (
                                events.map((event, index) => (
                                    <li key={index} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-3 py-2.5 text-small">
                                        <span className="flex-none text-ink-2 tabular-nums">{event.created_at.slice(0, 16)} UTC</span>
                                        <span className="min-w-0 flex-1">
                                            <span className="font-semibold">{event.field === 'status' ? 'Status' : 'Payment'}:</span> {event.old_value && `${label(event.field, event.old_value)} → `}
                                            {label(event.field, event.new_value)}
                                            <span className="block text-caption text-ink-2">
                                                {event.actor_role === 'admin' ? event.actor_email || 'Administrator' : event.actor_role === 'customer' ? 'Customer' : 'System'}
                                                {event.note && ` · ${event.note}`}
                                            </span>
                                        </span>
                                    </li>
                                ))
                            ) : (
                                <li className="px-3 py-2.5 text-small text-ink-2">No changes recorded.</li>
                            )}
                        </ol>
                    </section>
                </div>

                <div className="grid h-fit gap-4">
                    <section aria-labelledby="fulfil-h" className={box}>
                        <h2 id="fulfil-h" className="text-body font-semibold">
                            Fulfilment
                        </h2>
                        {actions.reject ? (
                            <>
                                <p className="mt-1 text-small text-ink-2">
                                    {actions.confirm ? 'Confirm the order or reject it with a reason.' : 'The payment must be accepted before this order can be confirmed.'}
                                </p>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {actions.confirm && <Action href={`${detail}/status`} label="Confirm order" expected={expected} fields={{ status: 'confirmed' }} />}
                                    <Link className="btn btn--destructive btn--sm" href={`${detail}/reject`}>
                                        Reject…
                                    </Link>
                                </div>
                            </>
                        ) : actions.next ? (
                            <>
                                <p className="mt-1 text-small text-ink-2">Next step: mark it {statusLabel(actions.next).toLowerCase()}.</p>
                                <div className="mt-3">
                                    <Action href={`${detail}/status`} label={`Mark as ${statusLabel(actions.next).toLowerCase()}`} expected={expected} fields={{ status: actions.next }} />
                                </div>
                            </>
                        ) : (
                            <>
                                <p className="mt-1 text-small text-ink-2">
                                    {order.status === 'cancelled'
                                        ? 'This order was cancelled and its stock restored.'
                                        : order.status === 'rejected'
                                          ? 'This order was rejected and its stock restored.'
                                          : 'This order is complete.'}
                                </p>
                                {order.status === 'rejected' && order.rejection_reason && <p className="mt-1 text-small">Reason: {order.rejection_reason}</p>}
                            </>
                        )}
                        {actions.cancel && (
                            <div className="mt-4 border-t border-line pt-3">
                                <Link className="btn btn--destructive btn--sm" href={`${detail}/cancel`}>
                                    Cancel order…
                                </Link>
                                <p className="mt-2 text-caption text-ink-2">Only before shipping. Every item goes back into stock and the change is audited.</p>
                            </div>
                        )}
                    </section>
                    <section aria-labelledby="pay-h" className={`${box} text-small`}>
                        <h2 id="pay-h" className="mb-2 flex flex-wrap items-center gap-2 text-body font-semibold">
                            Payment <PaymentChip status={order.payment_status} />
                        </h2>
                        {order.payment_method === 'card' ? (
                            <p className="flex items-center gap-2">
                                <Icon name="lock" size={16} className="flex-none text-info" />
                                {order.payment_brand || 'Card'} ending {order.payment_last4 || '––––'}
                            </p>
                        ) : order.payment_method === 'transfer' ? (
                            <>
                                <p>
                                    E-wallet or bank transfer
                                    {proof && (
                                        <>
                                            {' '}
                                            · reference <span className="font-mono">{proof.sender_reference}</span>
                                        </>
                                    )}
                                </p>
                                {proof && (
                                    <>
                                        <a href={`${detail}/proof`} target="_blank" rel="noopener" className="mt-3 inline-flex overflow-hidden rounded-sm border border-line bg-page">
                                            <img src={`${detail}/proof`} alt={`Proof of payment for order ${order.order_number}`} width="80" height="96" className="block h-24 w-20 object-contain" />
                                        </a>
                                        <p className="mt-1 text-caption text-ink-2">
                                            Uploaded {proof.uploaded_at.slice(0, 16)} UTC ·{' '}
                                            <a className="link" href={`${detail}/proof`} target="_blank" rel="noopener">
                                                Open full size
                                            </a>
                                            {proof.reviewed_at && ` · reviewed ${proof.reviewed_at.slice(0, 16)} UTC`}
                                        </p>
                                        {proof.review_note && <p className="mt-1 text-caption">Refused: {proof.review_note}</p>}
                                    </>
                                )}
                            </>
                        ) : (
                            <p>Cash on delivery</p>
                        )}
                        {actions.review_payment ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                                <Action href={`${detail}/payment`} label="Accept payment" expected={expected} fields={{ action: 'accept' }} />
                                <Link className="btn btn--destructive btn--sm" href={`${detail}/refuse`}>
                                    Refuse payment…
                                </Link>
                            </div>
                        ) : actions.cod_paid ? (
                            <div className="mt-3">
                                <Action href={`${detail}/payment`} label="Mark paid" expected={expected} fields={{ action: 'cod_paid' }} />
                            </div>
                        ) : order.payment_method === 'cod' && order.payment_status === 'unpaid' ? (
                            <p className="mt-2 text-caption text-ink-2">Mark it paid once the cash is collected at delivery.</p>
                        ) : null}
                    </section>
                    <section aria-labelledby="customer-h" className={`${box} text-small`}>
                        <h2 id="customer-h" className="mb-2 text-body font-semibold">
                            Customer
                        </h2>
                        <p>{order.customer_name}</p>
                        <p className="break-words text-ink-2">{order.customer_email}</p>
                        {order.customer_phone && <p className="text-ink-2">{order.customer_phone}</p>}
                        <p className="mt-2">
                            <Link className="link" href={`/admin/customers/${customer_key}`}>
                                All orders from this customer
                            </Link>
                        </p>
                    </section>
                    <section aria-labelledby="ship-h" className={`${box} text-small`}>
                        <h2 id="ship-h" className="mb-2 text-body font-semibold">
                            Shipping address
                        </h2>
                        <p>{order.shipping_address1}</p>
                        {order.shipping_address2 && <p>{order.shipping_address2}</p>}
                        <p>
                            {order.shipping_city} {order.shipping_postal_code}
                        </p>
                        <p>{region}</p>
                    </section>
                </div>
            </div>
        </StaffLayout>
    );
}
