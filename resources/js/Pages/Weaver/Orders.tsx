import { Link } from '@inertiajs/react';
import { PaymentChip, StatusChip } from '@/components/admin/chips';
import { money, Pagination, td, Th } from '@/components/admin/ui';
import WeaverShell from '@/components/weaver/WeaverShell';

type Row = { order_number: string; created_at: string; shipping_city: string; shipping_region: string; units: number; total_centavos: number; status: string; payment_status: string };

/** Orders that contain the weaver's bags (R36): their items and totals only. */
export default function Orders({ orders, total, page, pages, regions }: { orders: Row[]; total: number; page: number; pages: number; regions: Record<string, string> }) {
    return (
        <WeaverShell title="Orders" activeNav="orders">
            <h1 className="mb-4 text-h2 font-semibold">Orders</h1>
            <p className="sr-only" role="status">
                {total} {total === 1 ? 'order' : 'orders'} found
            </p>
            <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                <table className="w-full min-w-[640px] text-left text-small">
                    <caption className="sr-only">Orders with your bags</caption>
                    <thead>
                        <tr>
                            {['Order', 'Date', 'Delivery', 'Your items', 'Your total', 'Status', 'Payment'].map((heading) => (
                                <Th key={heading}>{heading}</Th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {orders.length > 0 ? (
                            orders.map((order) => (
                                <tr key={order.order_number} className="hover:bg-page">
                                    <td className={`${td} font-mono font-semibold`}>
                                        <Link className="touch-link inline-block py-0.5 underline-offset-4 hover:underline" href={`/weaver/orders/${encodeURIComponent(order.order_number)}`}>
                                            {order.order_number}
                                        </Link>
                                    </td>
                                    <td className={`${td} tabular-nums`}>{order.created_at.slice(0, 10)}</td>
                                    <td className={td}>
                                        {order.shipping_city}
                                        {order.shipping_city && ', '}
                                        {regions[order.shipping_region] ?? order.shipping_region}
                                    </td>
                                    <td className={`${td} tabular-nums`}>{order.units}</td>
                                    <td className={`${td} tabular-nums`}>{money(order.total_centavos)}</td>
                                    <td className={td}>
                                        <StatusChip status={order.status} />
                                    </td>
                                    <td className={td}>
                                        <PaymentChip status={order.payment_status} />
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={7} className="px-3 py-2.5 text-ink-2">
                                    No orders yet. Orders with your bags appear here.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <Pagination base="/weaver/orders" query={{}} page={page} pages={pages} />
        </WeaverShell>
    );
}
