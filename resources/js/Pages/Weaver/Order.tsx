import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { PaymentChip, StatusChip } from '@/components/admin/chips';
import { money, Th } from '@/components/admin/ui';
import WeaverShell from '@/components/weaver/WeaverShell';

type Props = {
    order: {
        order_number: string;
        status: string;
        payment_status: string;
        created_at: string;
        shipping_city: string;
        shipping_region: string;
        total_centavos: number;
        items: { name_snapshot: string; price_centavos: number; qty: number; line_total_centavos: number }[];
    };
    regions: Record<string, string>;
};

/** One order, showing only the weaver's own items (N10: no customer contact details). */
export default function Order({ order, regions }: Props) {
    const cell = 'border-b border-line px-3 py-2.5 align-middle';
    return (
        <WeaverShell title={`Order ${order.order_number}`} activeNav="orders">
            <Link href="/weaver/orders" className="btn btn--tertiary btn--sm">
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
                    Placed {order.created_at.slice(0, 16)} UTC · Delivery to {order.shipping_city}
                    {order.shipping_city && ', '}
                    {regions[order.shipping_region] ?? order.shipping_region}
                </p>
            </div>
            <section aria-labelledby="items-h" className="min-w-0">
                <h2 id="items-h" className="mb-2 text-body font-semibold">
                    Your items
                </h2>
                <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                    <table className="w-full min-w-[420px] text-left text-small">
                        <caption className="sr-only">Your items in order {order.order_number}</caption>
                        <thead>
                            <tr>
                                <Th>Bag</Th>
                                {['Price', 'Qty', 'Line total'].map((heading) => (
                                    <th key={heading} scope="col" className="border-b border-line bg-page px-3 py-2.5 text-caption font-semibold tracking-wide text-ink-2 uppercase text-right">
                                        {heading}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {order.items.map((item, index) => (
                                <tr key={index}>
                                    <td className={`${cell} font-semibold`}>{item.name_snapshot}</td>
                                    <td className={`${cell} text-right tabular-nums`}>{money(item.price_centavos)}</td>
                                    <td className={`${cell} text-right tabular-nums`}>{item.qty}</td>
                                    <td className={`${cell} text-right tabular-nums`}>{money(item.line_total_centavos)}</td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot className="tabular-nums">
                            <tr>
                                <th scope="row" colSpan={3} className="px-3 pt-3 pb-3 text-right font-semibold">
                                    Your total
                                </th>
                                <td className="px-3 pt-3 pb-3 text-right font-semibold">{money(order.total_centavos)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </section>
        </WeaverShell>
    );
}
