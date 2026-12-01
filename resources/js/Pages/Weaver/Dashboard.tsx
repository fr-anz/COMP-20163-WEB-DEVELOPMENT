import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { StatusChip } from '@/components/admin/chips';
import { money, td, Th } from '@/components/admin/ui';
import WeaverShell, { WeaverStockChip } from '@/components/weaver/WeaverShell';

type Props = {
    weaver: { display_name: string };
    earnings: { earned_centavos: number; pending_centavos: number; units: number };
    counts: { pending_review: number; active: number };
    low_stock: { id: number; name: string; stock: number; low_stock_threshold: number; is_available: boolean | number }[];
    recent: { order_number: string; units: number; total_centavos: number; status: string }[];
};

/** Weaver dashboard (R36–R37): earnings, listings, low stock and recent orders. */
export default function Dashboard({ weaver, earnings, counts, low_stock, recent }: Props) {
    const card = 'rounded-control border border-line bg-surface p-4';
    const big = 'mt-1 text-[26px] leading-none font-semibold tabular-nums';
    return (
        <WeaverShell title="Dashboard" activeNav="dashboard">
            <h1 className="text-h2 font-semibold">{weaver.display_name}</h1>
            <div className="mt-4 grid grid-cols-2 gap-3 @4xl:grid-cols-4">
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Earned</p>
                    <p className={big}>{money(earnings.earned_centavos)}</p>
                </div>
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Pending</p>
                    <p className={big}>{money(earnings.pending_centavos)}</p>
                </div>
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Units sold</p>
                    <p className={big}>{earnings.units}</p>
                </div>
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Pending review</p>
                    <p className={big}>{counts.pending_review}</p>
                    <p className="mt-1.5 text-caption text-ink-2">{counts.active} active in the shop</p>
                </div>
            </div>

            <div className="mt-6 grid gap-6 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                <section aria-labelledby="low-stock-h">
                    <h2 id="low-stock-h" className="mb-2 flex items-center gap-2 text-body font-semibold">
                        <Icon name="alert" size={18} /> Low-stock alerts
                    </h2>
                    <ul className="divide-y divide-line rounded-control border border-line bg-surface">
                        {low_stock.length > 0 ? (
                            low_stock.map((product) => (
                                <li key={product.id} className="flex items-center gap-3 px-3 py-2.5">
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-small font-semibold">{product.name}</p>
                                        <WeaverStockChip product={product} />
                                    </div>
                                    <Link className="btn btn--secondary btn--sm" href={`/weaver/stock/${product.id}/adjust`}>
                                        <span>Adjust</span>
                                        <span className="sr-only"> stock for {product.name}</span>
                                    </Link>
                                </li>
                            ))
                        ) : (
                            <li className="flex items-center gap-2 px-3 py-2.5 text-small text-ink-2">
                                <Icon name="check" size={16} />
                                None of your bags is at or below its low-stock threshold.
                            </li>
                        )}
                    </ul>
                </section>
                <section aria-labelledby="recent-h" className="min-w-0">
                    <h2 id="recent-h" className="mb-2 text-body font-semibold">
                        Recent orders
                    </h2>
                    <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                        <table className="w-full min-w-[640px] text-left text-small">
                            <caption className="sr-only">Recent orders with your bags</caption>
                            <thead>
                                <tr>
                                    {['Order', 'Your items', 'Your total', 'Status'].map((heading) => (
                                        <Th key={heading}>{heading}</Th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {recent.length > 0 ? (
                                    recent.map((order) => (
                                        <tr key={order.order_number}>
                                            <td className={`${td} font-mono font-semibold`}>
                                                <Link className="touch-link inline-block py-1 underline-offset-4 hover:underline" href={`/weaver/orders/${encodeURIComponent(order.order_number)}`}>
                                                    {order.order_number}
                                                </Link>
                                            </td>
                                            <td className={`${td} tabular-nums`}>{order.units}</td>
                                            <td className={`${td} tabular-nums`}>{money(order.total_centavos)}</td>
                                            <td className={td}>
                                                <StatusChip status={order.status} />
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={4} className="px-3 py-2.5 text-ink-2">
                                            No orders yet. Orders with your bags appear here.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        </WeaverShell>
    );
}
