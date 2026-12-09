import { Link } from '@inertiajs/react';
import { useState } from 'react';
import FilterToggle from '@/components/FilterToggle';
import { methodLabel, PaymentChip, paymentLabel, StatusChip, statusLabel } from '@/components/admin/chips';
import { money, Pagination, StaffForm, td, Th } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Row = {
    order_number: string;
    created_at: string;
    customer_name: string;
    shipping_region: string;
    items: number;
    total_centavos: number;
    status: string;
    payment_status: string;
    payment_method: string;
};

type Props = {
    orders: Row[];
    total: number;
    page: number;
    pages: number;
    status: string;
    payment: string;
    method: string;
    from: string;
    to: string;
    statuses: string[];
    payment_statuses: string[];
    methods: string[];
    regions: Record<string, string>;
};

/** Orders (R22): filter by status, payment, method and date. */
export default function Orders(props: Props) {
    const { orders, total, page, pages, status, payment, method, from, to, statuses, payment_statuses, methods, regions } = props;
    const active = [status, payment, method, from, to].filter(Boolean).length;
    const filtered = active > 0;
    const [filtersOpen, setFiltersOpen] = useState(false);
    const query = Object.fromEntries(Object.entries({ status, payment, method, from, to }).filter(([, v]) => v));

    return (
        <StaffLayout title="Orders" activeNav="orders">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 @4xl:items-end">
                <h1 className="text-h2 font-semibold">Orders</h1>
                <FilterToggle controls="order-filters" open={filtersOpen} onToggle={() => setFiltersOpen(!filtersOpen)} active={active} />
                <StaffForm id="order-filters" action="/admin/orders" method="get" onChangeSubmit className={`v3-filters${filtersOpen ? ' is-open' : ''}`}>
                    <div className="v3-filters__wide">
                        <label htmlFor="filter-status" className="field-label">
                            Status
                        </label>
                        <select id="filter-status" name="status" className="input" defaultValue={status}>
                            <option value="">All statuses</option>
                            {statuses.map((value) => (
                                <option key={value} value={value}>
                                    {statusLabel(value)}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="filter-payment" className="field-label">
                            Payment
                        </label>
                        <select id="filter-payment" name="payment" className="input" defaultValue={payment}>
                            <option value="">All payments</option>
                            {payment_statuses.map((value) => (
                                <option key={value} value={value}>
                                    {paymentLabel(value)}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="filter-method" className="field-label">
                            Method
                        </label>
                        <select id="filter-method" name="method" className="input" defaultValue={method}>
                            <option value="">All methods</option>
                            {methods.map((value) => (
                                <option key={value} value={value}>
                                    {methodLabel(value)}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="filter-from" className="field-label">
                            From
                        </label>
                        <input id="filter-from" name="from" type="date" className="input" defaultValue={from} />
                    </div>
                    <div>
                        <label htmlFor="filter-to" className="field-label">
                            To
                        </label>
                        <input id="filter-to" name="to" type="date" className="input" defaultValue={to} />
                    </div>
                    {filtered && (
                        <Link href="/admin/orders" className="btn btn--secondary v3-filters__wide inline-flex">
                            Clear filters
                        </Link>
                    )}
                </StaffForm>
            </div>
            <p className="sr-only" role="status">
                {total} {total === 1 ? 'order' : 'orders'} found
            </p>
            <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                <table className="w-full min-w-[640px] text-left text-small">
                    <caption className="sr-only">Orders</caption>
                    <thead>
                        <tr>
                            {['Order', 'Date', 'Customer', 'Region', 'Items', 'Total', 'Status', 'Payment'].map((heading) => (
                                <Th key={heading}>{heading}</Th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {orders.length > 0 ? (
                            orders.map((order) => (
                                <tr key={order.order_number} className="hover:bg-page">
                                    <td className={`${td} font-mono font-semibold whitespace-nowrap`}>
                                        <Link className="touch-link inline-block py-0.5 underline-offset-4 hover:underline" href={`/admin/orders/${encodeURIComponent(order.order_number)}`}>
                                            {order.order_number}
                                        </Link>
                                    </td>
                                    <td className={`${td} tabular-nums whitespace-nowrap`}>{order.created_at.slice(0, 10)}</td>
                                    <td className={td}>{order.customer_name}</td>
                                    <td className={td}>{regions[order.shipping_region] ?? order.shipping_region}</td>
                                    <td className={`${td} tabular-nums`}>{order.items}</td>
                                    <td className={`${td} tabular-nums`}>{money(order.total_centavos)}</td>
                                    <td className={td}>
                                        <StatusChip status={order.status} />
                                    </td>
                                    <td className={td}>
                                        <span className="flex flex-col items-start gap-1">
                                            <PaymentChip status={order.payment_status} />
                                            <span className="text-caption text-ink-2">{methodLabel(order.payment_method)}</span>
                                        </span>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={8} className="px-3 py-2.5 text-ink-2">
                                    {filtered ? (
                                        <>
                                            No orders match these filters.{' '}
                                            <Link className="link" href="/admin/orders">
                                                Show all orders
                                            </Link>
                                        </>
                                    ) : (
                                        'No orders yet. Orders appear here once customers check out.'
                                    )}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <Pagination base="/admin/orders" query={query} page={page} pages={pages} />
        </StaffLayout>
    );
}
