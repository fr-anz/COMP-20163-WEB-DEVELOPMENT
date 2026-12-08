import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { PaymentChip, StatusChip, StockChip } from '@/components/admin/chips';
import { money, td, Th } from '@/components/admin/ui';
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
        recent: { order_number: string; shipping_region: string; total_centavos: number; status: string; payment_status: string }[];
    };
};

const regionLabel = (regions: Record<string, unknown>, key: string) => {
    const value = regions[key];
    return typeof value === 'string' ? value : (value as { label?: string } | undefined)?.label ?? key;
};

/** Admin dashboard: orders to act on, sales, stock health and recent orders. */
export default function Dashboard({ metrics, summary, regions }: Props) {
    const card = 'rounded-control border border-line bg-surface p-4';
    const big = 'mt-1 text-[26px] leading-none font-semibold tabular-nums';
    return (
        <StaffLayout title="Dashboard" activeNav="dashboard">
            <h1 className="text-h2 font-semibold">Dashboard</h1>
            {metrics.pending_review > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-control border border-line bg-warning-bg px-4 py-3 text-warning" role="status">
                    <Icon name="history" size={20} className="flex-none" />
                    <p className="min-w-0 flex-1 text-small font-medium">
                        {metrics.pending_review === 1 ? '1 weaver bag is' : `${metrics.pending_review} weaver bags are`} waiting for review. They appear in the shop once approved.
                    </p>
                    <Link className="btn btn--secondary btn--sm" href="/admin/products?stock=pending">
                        Review bags
                    </Link>
                </div>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3 @4xl:grid-cols-4">
                <Link href="/admin/orders?status=pending" className={`${card} hover:bg-inset`}>
                    <p className="text-caption font-medium text-ink-2">Orders to confirm</p>
                    <p className={big}>{summary.to_confirm}</p>
                    <p className="mt-1.5 text-caption text-ink-2">{summary.today} placed today</p>
                </Link>
                <Link href="/admin/orders?method=transfer&payment=for_verification" className={`${card} hover:bg-inset`}>
                    <p className="text-caption font-medium text-ink-2">Payments to verify</p>
                    <p className={`${big}${summary.payments_to_verify > 0 ? ' text-warning' : ''}`}>{summary.payments_to_verify}</p>
                    <p className="mt-1.5 text-caption text-ink-2">Transfers waiting for review</p>
                </Link>
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Sales today</p>
                    <p className={big}>{money(summary.sales_today)}</p>
                </div>
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Sales this month</p>
                    <p className={big}>{money(summary.sales_month)}</p>
                    <p className="mt-1.5 text-caption text-ink-2">{money(summary.sales_total)} overall</p>
                </div>
            </div>
            <section aria-labelledby="by-status-h" className="mt-3">
                <h2 id="by-status-h" className="sr-only">
                    Orders by status
                </h2>
                <ul className="flex flex-wrap gap-2">
                    {Object.entries(summary.by_status).map(([status, count]) => (
                        <li key={status}>
                            <Link className="inline-flex items-center gap-2 rounded-control border border-line bg-surface px-3 py-1.5 text-small hover:bg-inset" href={`/admin/orders?status=${status}`}>
                                <StatusChip status={status} />
                                <span className="font-semibold tabular-nums">{count}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>
            <div className="mt-3 grid grid-cols-2 gap-3 @4xl:grid-cols-4">
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Active products</p>
                    <p className={big}>{metrics.active}</p>
                </div>
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Units in stock</p>
                    <p className={big}>{metrics.units}</p>
                </div>
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Low or sold out</p>
                    <p className={`${big}${metrics.low_or_out > 0 ? ' text-warning' : ''}`}>{metrics.low_or_out}</p>
                    <p className="mt-1.5 text-caption text-ink-2">{metrics.thresholds.length === 1 ? `Threshold ≤ ${metrics.thresholds[0]}` : 'At or below each threshold'}</p>
                </div>
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Orders to fulfil</p>
                    <p className={big}>{summary.to_fulfil}</p>
                    <p className="mt-1.5 text-caption text-ink-2">{summary.today} placed today</p>
                </div>
            </div>

            <div className="mt-6 grid gap-6 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                <section aria-labelledby="low-stock-h">
                    <h2 id="low-stock-h" className="mb-2 flex items-center gap-2 text-body font-semibold">
                        <Icon name="alert" size={18} /> Low-stock alerts
                    </h2>
                    <ul className="divide-y divide-line rounded-control border border-line bg-surface">
                        {metrics.low_stock.length > 0 ? (
                            metrics.low_stock.map((product) => (
                                <li key={product.id} className="flex items-center gap-3 px-3 py-2.5">
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-small font-semibold">{product.name}</p>
                                        <StockChip product={product} />
                                    </div>
                                    <Link className="btn btn--secondary btn--sm" href={`/admin/inventory/${product.id}/adjust`}>
                                        <span>Adjust</span>
                                        <span className="sr-only"> stock for {product.name}</span>
                                    </Link>
                                </li>
                            ))
                        ) : (
                            <li className="flex items-center gap-2 px-3 py-2.5 text-small text-ink-2">
                                <Icon name="check" size={16} />
                                No active bag is at or below its low-stock threshold.
                            </li>
                        )}
                    </ul>
                    {metrics.unassigned.length > 0 && (
                        <>
                            <h2 id="unassigned-h" className="mt-6 mb-2 flex items-center gap-2 text-body font-semibold">
                                <Icon name="alert" size={18} /> Products without a weaver
                            </h2>
                            <ul className="divide-y divide-line rounded-control border border-line bg-surface" aria-labelledby="unassigned-h">
                                {metrics.unassigned.map((product) => (
                                    <li key={product.id} className="flex items-center gap-3 px-3 py-2.5">
                                        <p className="min-w-0 flex-1 truncate text-small font-semibold">{product.name}</p>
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
                <section aria-labelledby="recent-h" className="min-w-0">
                    <h2 id="recent-h" className="mb-2 text-body font-semibold">
                        Recent orders
                    </h2>
                    <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                        <table className="w-full min-w-[640px] text-left text-small">
                            <caption className="sr-only">Recent orders</caption>
                            <thead>
                                <tr>
                                    {['Order', 'Region', 'Total', 'Status', 'Payment'].map((heading) => (
                                        <Th key={heading}>{heading}</Th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {summary.recent.length > 0 ? (
                                    summary.recent.map((order) => (
                                        <tr key={order.order_number}>
                                            <td className={`${td} font-mono font-semibold`}>
                                                <Link className="touch-link inline-block py-1 underline-offset-4 hover:underline" href={`/admin/orders/${encodeURIComponent(order.order_number)}`}>
                                                    {order.order_number}
                                                </Link>
                                            </td>
                                            <td className={td}>{regionLabel(regions, order.shipping_region)}</td>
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
                                        <td colSpan={5} className="px-3 py-2.5 text-ink-2">
                                            No orders yet. Orders appear here once customers check out.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        </StaffLayout>
    );
}
