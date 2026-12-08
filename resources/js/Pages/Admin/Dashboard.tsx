import { Link } from '@inertiajs/react';
import Icon, { type IconName } from '@/components/Icon';
import { PaymentChip, StatusChip, StockChip, statusLabel } from '@/components/admin/chips';
import { money } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Props = {
    regions: Record<string, unknown>;
    metrics: {
        active: number;
        units: number;
        low_or_out: number;
        pending_review: number;
        thresholds: number[];
        low_stock: { id: number; name: string; stock: number; low_stock_threshold: number }[];
        unassigned: { id: number; name: string }[];
    };
    summary: {
        to_confirm: number;
        today: number;
        payments_to_verify: number;
        sales_today: number;
        sales_month: number;
        sales_total: number;
        to_fulfil: number;
        by_status: Record<string, number>;
        sales_week: { date: string; orders: number; total_centavos: number }[];
        recent: { order_number: string; customer_name: string; shipping_region: string; total_centavos: number; status: string; payment_status: string; created_at: string }[];
    };
};

type Task = { label: string; count: number; href: string; icon: IconName; note: string; clear: string };

const CLOSED = ['rejected', 'cancelled'];

const regionLabel = (regions: Record<string, unknown>, key: string) => {
    const value = regions[key];
    return typeof value === 'string' ? value : (value as { label?: string } | undefined)?.label ?? key;
};

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Stored timestamps are UTC ("2026-12-05 03:20:08"); show them in the viewer's time zone. */
const placedAt = (stamp: string) =>
    new Date(`${stamp.replace(' ', 'T')}Z`).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

const weekday = (date: string, style: 'short' | 'long') => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-PH', { weekday: style, ...(style === 'long' ? { day: 'numeric', month: 'short' } : {}), timeZone: 'UTC' });

/** Admin dashboard: what needs action first, then sales, order flow, recent orders and stock health. */
export default function Dashboard({ metrics, summary, regions }: Props) {
    const soldOut = metrics.low_stock.filter((product) => product.stock === 0).length;
    const tasks: Task[] = [
        { label: 'Orders to confirm', count: summary.to_confirm, href: '/admin/orders?status=pending', icon: 'orders', note: `${summary.today} placed today`, clear: 'No orders waiting' },
        { label: 'Payments to verify', count: summary.payments_to_verify, href: '/admin/orders?method=transfer&payment=for_verification', icon: 'bank', note: 'Bank transfers to check', clear: 'No transfers waiting' },
        { label: 'Bags to review', count: metrics.pending_review, href: '/admin/products?stock=pending', icon: 'bag', note: 'Shown in the shop once approved', clear: 'No weaver bags waiting' },
        {
            label: 'Low or sold out',
            count: metrics.low_or_out,
            href: `/admin/inventory?stock=${soldOut > 0 && soldOut === metrics.low_or_out ? 'out' : 'low'}`,
            icon: 'box',
            note: soldOut > 0 ? `${soldOut} sold out` : metrics.thresholds.length === 1 ? `At or below ${metrics.thresholds[0]} left` : 'At or below their threshold',
            clear: 'Stock levels are healthy',
        },
    ];
    const due = tasks.filter((task) => task.count > 0).length;
    const week = summary.sales_week;
    const weekTotal = week.reduce((sum, day) => sum + day.total_centavos, 0);
    const weekOrders = week.reduce((sum, day) => sum + day.orders, 0);
    const weekPeak = Math.max(1, ...week.map((day) => day.total_centavos));
    const statuses = Object.entries(summary.by_status);
    const statusPeak = Math.max(1, ...statuses.map(([, count]) => count));
    const today = new Date().toLocaleDateString('en-PH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    return (
        <StaffLayout title="Dashboard" activeNav="dashboard">
            <div className="v3-dash">
                <header className="v3-dash__head">
                    <div className="min-w-0">
                        <p className="v3-dash__date">{today}</p>
                        <h1 className="text-h2 font-semibold">Dashboard</h1>
                        <p className="v3-dash__lead">{due > 0 ? `${plural(due, 'task needs', 'tasks need')} your attention.` : 'You’re all caught up. Nothing needs your attention right now.'}</p>
                    </div>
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
                                <Link href={task.href} className="v3-task" data-due={task.count > 0 || undefined}>
                                    <span className="v3-task__top">
                                        <span className="v3-task__icon">
                                            <Icon name={task.icon} size={20} />
                                        </span>
                                        <Icon name="arrow-right" size={18} className="v3-task__arrow" />
                                    </span>
                                    <span className="v3-task__label">{task.label}</span>
                                    <span className="v3-task__count">{task.count}</span>
                                    <span className="v3-task__note">
                                        {task.count > 0 ? (
                                            task.note
                                        ) : (
                                            <>
                                                <Icon name="check" size={14} /> {task.clear}
                                            </>
                                        )}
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
                            <p className="v3-dash-panel__meta">Excludes rejected and cancelled orders</p>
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
                                <span>Last 7 days</span>
                                <span className="tabular-nums">
                                    {money(weekTotal)} · {plural(weekOrders, 'order', 'orders')}
                                </span>
                            </figcaption>
                            <ol className="v3-chart__bars">
                                {week.map((day, index) => {
                                    const isToday = index === week.length - 1;
                                    return (
                                        <li key={day.date} className="v3-chart__day" data-today={isToday || undefined}>
                                            <span className="v3-chart__track" title={`${weekday(day.date, 'long')}: ${money(day.total_centavos)}`}>
                                                <span className="v3-chart__bar" style={{ height: `${day.total_centavos > 0 ? Math.max(4, (day.total_centavos / weekPeak) * 100) : 0}%` }} />
                                            </span>
                                            <span className="v3-chart__label" aria-hidden="true">
                                                {isToday ? 'Today' : weekday(day.date, 'short')}
                                            </span>
                                            <span className="sr-only">
                                                {weekday(day.date, 'long')}: {money(day.total_centavos)} from {plural(day.orders, 'order', 'orders')}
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
                            <p className="v3-dash-panel__meta">
                                {summary.to_fulfil} open to fulfil · {summary.today} placed today
                            </p>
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
                </div>

                <div className="v3-dash__row v3-dash__row--main">
                    <section className="v3-dash-panel v3-dash-panel--flush" aria-labelledby="recent-h">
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
                            <table className="v3-orders">
                                <caption className="sr-only">Recent orders</caption>
                                <thead>
                                    <tr>
                                        <th scope="col">Order</th>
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
                                                <span className="v3-orders__sub">
                                                    {order.customer_name} · {regionLabel(regions, order.shipping_region)}
                                                </span>
                                            </td>
                                            <td className="v3-orders__date">{placedAt(order.created_at)}</td>
                                            <td className="v3-orders__num">{money(order.total_centavos)}</td>
                                            <td className="v3-orders__chip">
                                                <StatusChip status={order.status} />
                                            </td>
                                            <td className="v3-orders__chip">
                                                <PaymentChip status={order.payment_status} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <p className="v3-empty">
                                <Icon name="orders" size={20} />
                                No orders yet. Orders appear here once customers check out.
                            </p>
                        )}
                    </section>

                    <section className="v3-dash-panel v3-dash-panel--flush" aria-labelledby="stock-h">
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
                        <h3 className="v3-stock__heading">Low-stock alerts</h3>
                        {metrics.low_stock.length > 0 ? (
                            <ul className="v3-list">
                                {metrics.low_stock.map((product) => (
                                    <li key={product.id}>
                                        <div className="min-w-0 flex-1">
                                            <p className="v3-list__name">{product.name}</p>
                                            <p className="v3-list__meta">
                                                <StockChip product={product} />
                                                <span>Alert at {product.low_stock_threshold}</span>
                                            </p>
                                        </div>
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
                                No active bag is at or below its low-stock threshold.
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
                    </section>
                </div>
            </div>
        </StaffLayout>
    );
}
