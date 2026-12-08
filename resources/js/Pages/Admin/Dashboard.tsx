import { Link } from '@inertiajs/react';
import Icon, { type IconName } from '@/components/Icon';
import { PaymentChip, StatusChip, StockChip, statusLabel } from '@/components/admin/chips';
import { money } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Props = {
    metrics: {
        active: number;
        units: number;
        low_or_out: number;
        pending_review: number;
        low_stock: { id: number; name: string; stock: number; low_stock_threshold: number }[];
        unassigned: { id: number; name: string }[];
    };
    summary: {
        to_confirm: number;
        payments_to_verify: number;
        sales_today: number;
        sales_month: number;
        sales_total: number;
        by_status: Record<string, number>;
        sales_week: { date: string; orders: number; total_centavos: number }[];
        recent: { order_number: string; customer_name: string; total_centavos: number; status: string; payment_status: string; created_at: string }[];
    };
};

type Task = { label: string; count: number; href: string; icon: IconName };

const CLOSED = ['rejected', 'cancelled'];

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Stored timestamps are UTC ("2026-12-05 03:20:08"); show them in the viewer's time zone. */
const placedAt = (stamp: string) =>
    new Date(`${stamp.replace(' ', 'T')}Z`).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

const weekday = (date: string, style: 'short' | 'long') => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-PH', { weekday: style, ...(style === 'long' ? { day: 'numeric', month: 'short' } : {}), timeZone: 'UTC' });

/** Admin dashboard, sized to fit one screen on desktop: queues to act on, sales, order flow, stock and recent orders. */
export default function Dashboard({ metrics, summary }: Props) {
    const soldOut = metrics.low_stock.filter((product) => product.stock === 0).length;
    const tasks: Task[] = [
        { label: 'Orders to confirm', count: summary.to_confirm, href: '/admin/orders?status=pending', icon: 'orders' },
        { label: 'Payments to verify', count: summary.payments_to_verify, href: '/admin/orders?method=transfer&payment=for_verification', icon: 'bank' },
        { label: 'Bags to review', count: metrics.pending_review, href: '/admin/products?stock=pending', icon: 'bag' },
        { label: 'Low or sold out', count: metrics.low_or_out, href: `/admin/inventory?stock=${soldOut > 0 && soldOut === metrics.low_or_out ? 'out' : 'low'}`, icon: 'box' },
    ];
    const week = summary.sales_week;
    const weekPeak = Math.max(1, ...week.map((day) => day.total_centavos));
    const statuses = Object.entries(summary.by_status);
    const statusPeak = Math.max(1, ...statuses.map(([, count]) => count));

    return (
        <StaffLayout title="Dashboard" activeNav="dashboard">
            <div className="v3-dash">
                <header className="v3-dash__head">
                    <h1 className="text-h2 font-semibold">Dashboard</h1>
                    <div className="v3-dash__actions">
                        <Link className="btn btn--secondary btn--sm" href="/admin/orders">
                            <Icon name="orders" size={18} />
                            <span>All orders</span>
                        </Link>
                        <Link className="btn btn--primary btn--sm" href="/admin/products/new">
                            <Icon name="plus" size={18} />
                            <span>Add product</span>
                        </Link>
                    </div>
                </header>

                <section aria-labelledby="tasks-h">
                    <h2 id="tasks-h" className="sr-only">
                        Needs your attention
                    </h2>
                    <ul className="v3-dash__tasks">
                        {tasks.map((task) => (
                            <li key={task.label}>
                                <Link href={task.href} className="v3-task">
                                    <span className="v3-task__icon">
                                        <Icon name={task.icon} size={20} />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="v3-task__label">{task.label}</span>
                                        <span className="v3-task__count">{task.count}</span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>

                <div className="v3-dash__row">
                    <section className="v3-dash-panel" aria-labelledby="sales-h">
                        <div className="v3-dash-panel__head">
                            <h2 id="sales-h" className="v3-dash-panel__title">
                                Sales
                            </h2>
                        </div>
                        <dl className="v3-dash__figures">
                            <div>
                                <dt>Today</dt>
                                <dd>{money(summary.sales_today)}</dd>
                            </div>
                            <div>
                                <dt>This month</dt>
                                <dd>{money(summary.sales_month)}</dd>
                            </div>
                            <div>
                                <dt>All time</dt>
                                <dd>{money(summary.sales_total)}</dd>
                            </div>
                        </dl>
                        <figure className="v3-chart" aria-labelledby="week-h">
                            <figcaption id="week-h" className="v3-chart__caption">
                                Last 7 days
                            </figcaption>
                            <ol className="v3-chart__bars">
                                {week.map((day, index) => {
                                    const isToday = index === week.length - 1;
                                    const height = day.total_centavos > 0 ? Math.max(4, (day.total_centavos / weekPeak) * 82) : 0;
                                    return (
                                        <li key={day.date} className="v3-chart__day" data-today={isToday || undefined}>
                                            <span className="v3-chart__track" title={`${weekday(day.date, 'long')}: ${money(day.total_centavos)}`}>
                                                <span className="v3-chart__bar" style={{ height: `${height}%` }} />
                                                {day.orders > 0 && (
                                                    <span className="v3-chart__value" style={{ bottom: `calc(${height}% + 4px)` }} aria-hidden="true">
                                                        {plural(day.orders, 'sale', 'sales')}
                                                    </span>
                                                )}
                                            </span>
                                            <span className="v3-chart__label" aria-hidden="true">
                                                {isToday ? 'Today' : weekday(day.date, 'short')}
                                            </span>
                                            <span className="sr-only">
                                                {weekday(day.date, 'long')}: {plural(day.orders, 'sale', 'sales')}, {money(day.total_centavos)}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ol>
                        </figure>
                    </section>

                    <section className="v3-dash-panel" aria-labelledby="status-h">
                        <div className="v3-dash-panel__head">
                            <h2 id="status-h" className="v3-dash-panel__title">
                                Orders by status
                            </h2>
                        </div>
                        <ul className="v3-status">
                            {statuses.map(([status, count]) => (
                                <li key={status} data-closed={CLOSED.includes(status) || undefined}>
                                    <Link href={`/admin/orders?status=${status}`} className="v3-status__row" data-status={status} aria-label={`${statusLabel(status)}: ${plural(count, 'order', 'orders')}`}>
                                        <StatusChip status={status} />
                                        <span className="v3-status__track" aria-hidden="true">
                                            <span className="v3-status__bar" style={{ width: `${count > 0 ? Math.max(3, (count / statusPeak) * 100) : 0}%` }} />
                                        </span>
                                        <span className="v3-status__count" aria-hidden="true">
                                            {count}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section className="v3-dash-panel" aria-labelledby="stock-h">
                        <div className="v3-dash-panel__head">
                            <h2 id="stock-h" className="v3-dash-panel__title">
                                Stock
                            </h2>
                            <Link href="/admin/inventory" className="v3-dash-panel__link">
                                Inventory
                                <Icon name="arrow-right" size={16} />
                            </Link>
                        </div>
                        <dl className="v3-stock__totals">
                            <div>
                                <dt>Active products</dt>
                                <dd>{metrics.active}</dd>
                            </div>
                            <div>
                                <dt>Units in stock</dt>
                                <dd>{metrics.units}</dd>
                            </div>
                        </dl>
                        <div className="v3-dash-panel__body">
                            <h3 className="v3-stock__heading">Low stock</h3>
                            {metrics.low_stock.length > 0 ? (
                                <ul className="v3-list">
                                    {metrics.low_stock.map((product) => (
                                        <li key={product.id}>
                                            <p className="v3-list__name min-w-0 flex-1">{product.name}</p>
                                            <StockChip product={product} />
                                            <Link className="btn btn--secondary btn--sm" href={`/admin/inventory/${product.id}/adjust`}>
                                                <span>Adjust</span>
                                                <span className="sr-only"> stock for {product.name}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="v3-empty">
                                    <Icon name="check" size={20} />
                                    No active bag is low on stock.
                                </p>
                            )}
                            {metrics.unassigned.length > 0 && (
                                <>
                                    <h3 id="unassigned-h" className="v3-stock__heading">
                                        Products without a weaver
                                    </h3>
                                    <ul className="v3-list" aria-labelledby="unassigned-h">
                                        {metrics.unassigned.map((product) => (
                                            <li key={product.id}>
                                                <p className="v3-list__name min-w-0 flex-1">{product.name}</p>
                                                <Link className="btn btn--secondary btn--sm" href={`/admin/products/${product.id}/edit`}>
                                                    <span>Edit</span>
                                                    <span className="sr-only"> {product.name}</span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </>
                            )}
                        </div>
                    </section>
                </div>

                <section className="v3-dash-panel" aria-labelledby="recent-h">
                    <div className="v3-dash-panel__head">
                        <h2 id="recent-h" className="v3-dash-panel__title">
                            Recent orders
                        </h2>
                        <Link href="/admin/orders" className="v3-dash-panel__link">
                            View all<span className="sr-only"> orders</span>
                            <Icon name="arrow-right" size={16} />
                        </Link>
                    </div>
                    {summary.recent.length > 0 ? (
                        <div className="v3-dash-panel__body">
                            <table className="v3-orders">
                                <caption className="sr-only">Recent orders</caption>
                                <thead>
                                    <tr>
                                        <th scope="col">Order</th>
                                        <th scope="col">Customer</th>
                                        <th scope="col">Placed</th>
                                        <th scope="col" className="v3-orders__num">
                                            Total
                                        </th>
                                        <th scope="col">Status</th>
                                        <th scope="col">Payment</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {summary.recent.map((order) => (
                                        <tr key={order.order_number}>
                                            <td className="v3-orders__order">
                                                <Link href={`/admin/orders/${encodeURIComponent(order.order_number)}`} className="v3-orders__link">
                                                    {order.order_number}
                                                </Link>
                                            </td>
                                            <td className="v3-orders__customer">{order.customer_name}</td>
                                            <td className="v3-orders__date">{placedAt(order.created_at)}</td>
                                            <td className="v3-orders__num">{money(order.total_centavos)}</td>
                                            <td className="v3-orders__status">
                                                <StatusChip status={order.status} />
                                            </td>
                                            <td className="v3-orders__payment">
                                                <PaymentChip status={order.payment_status} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="v3-empty">
                            <Icon name="orders" size={20} />
                            No orders yet.
                        </p>
                    )}
                </section>
            </div>
        </StaffLayout>
    );
}
