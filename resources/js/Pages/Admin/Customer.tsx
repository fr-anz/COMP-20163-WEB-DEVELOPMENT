import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { PaymentChip, StatusChip } from '@/components/admin/chips';
import { money, td, Th } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Order = {
    order_number: string;
    created_at: string;
    customer_name: string;
    shipping_address1: string;
    shipping_city: string;
    shipping_region: string;
    items: number;
    total_centavos: number;
    status: string;
    payment_status: string;
};

/** One customer's orders. */
export default function Customer({ customer, regions }: { customer: { name: string; email: string; phone: string; spent: number; orders: Order[] }; regions: Record<string, string> }) {
    const count = customer.orders.length;
    return (
        <StaffLayout title={customer.name} activeNav="customers">
            <Link href="/admin/customers" className="btn btn--tertiary btn--sm">
                <Icon name="arrow-left" size={18} />
                <span>All customers</span>
            </Link>
            <div className="mt-2 mb-4">
                <h1 className="text-h2 font-semibold">{customer.name}</h1>
                <p className="mt-1 break-words text-small text-ink-2">
                    {customer.email}
                    {customer.phone && ` · ${customer.phone}`}
                </p>
                <p className="mt-1 text-small">
                    {count} {count === 1 ? 'order' : 'orders'} · {money(customer.spent)} spent
                </p>
            </div>
            <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                <table className="w-full min-w-[640px] text-left text-small">
                    <caption className="sr-only">Orders from {customer.email}</caption>
                    <thead>
                        <tr>
                            {['Order', 'Date', 'Ship to', 'Items', 'Total', 'Status', 'Payment'].map((heading) => (
                                <Th key={heading}>{heading}</Th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {customer.orders.map((order) => (
                            <tr key={order.order_number} className="hover:bg-page">
                                <td className={`${td} font-mono font-semibold`}>
                                    <Link className="touch-link underline-offset-4 hover:underline" href={`/admin/orders/${encodeURIComponent(order.order_number)}`}>
                                        {order.order_number}
                                    </Link>
                                </td>
                                <td className={`${td} tabular-nums`}>{order.created_at.slice(0, 10)}</td>
                                <td className={td}>
                                    {order.customer_name}
                                    <span className="block text-caption text-ink-2">
                                        {[order.shipping_address1, order.shipping_city, regions[order.shipping_region] ?? order.shipping_region].filter(Boolean).join(', ')}
                                    </span>
                                </td>
                                <td className={`${td} tabular-nums`}>{order.items}</td>
                                <td className={`${td} tabular-nums`}>{money(order.total_centavos)}</td>
                                <td className={td}>
                                    <StatusChip status={order.status} />
                                </td>
                                <td className={td}>
                                    <PaymentChip status={order.payment_status} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </StaffLayout>
    );
}
