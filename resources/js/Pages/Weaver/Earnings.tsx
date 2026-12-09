import { Link } from '@inertiajs/react';
import { useState } from 'react';
import FilterToggle from '@/components/FilterToggle';
import { money, StaffForm, td, Th } from '@/components/admin/ui';
import WeaverShell, { BucketChip } from '@/components/weaver/WeaverShell';

type Item = { order_number: string; created_at: string; name_snapshot: string; qty: number; line_total_centavos: number; bucket: string };
type Earnings = { from: string | null; to: string | null; earned_centavos: number; pending_centavos: number; units: number; share_percent: number; items: Item[] };

/** Earnings (R37): earned once delivered and paid; no commission, shipping excluded. */
export default function Earnings({ earnings }: { earnings: Earnings }) {
    const card = 'rounded-control border border-line bg-surface p-4';
    const big = 'mt-1 text-[26px] leading-none font-semibold tabular-nums';
    const count = earnings.items.length;
    const active = [earnings.from, earnings.to].filter(Boolean).length;
    const [filtersOpen, setFiltersOpen] = useState(false);
    return (
        <WeaverShell title="Earnings" activeNav="earnings">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 @4xl:items-end">
                <h1 className="text-h2 font-semibold">Earnings</h1>
                <FilterToggle controls="earnings-filters" open={filtersOpen} onToggle={() => setFiltersOpen(!filtersOpen)} active={active} />
                <StaffForm id="earnings-filters" action="/weaver/earnings" method="get" onChangeSubmit className={`v3-filters${filtersOpen ? ' is-open' : ''}`}>
                    <div>
                        <label htmlFor="filter-from" className="field-label">
                            From
                        </label>
                        <input id="filter-from" name="from" type="date" className="input" defaultValue={earnings.from ?? ''} />
                    </div>
                    <div>
                        <label htmlFor="filter-to" className="field-label">
                            To
                        </label>
                        <input id="filter-to" name="to" type="date" className="input" defaultValue={earnings.to ?? ''} />
                    </div>
                    {active > 0 && (
                        <Link href="/weaver/earnings" className="btn btn--secondary v3-filters__wide inline-flex">
                            Clear dates
                        </Link>
                    )}
                </StaffForm>
            </div>
            <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Earned</p>
                    <p className={big}>{money(earnings.earned_centavos)}</p>
                    <p className="mt-1.5 text-caption text-ink-2">Delivered and paid</p>
                </div>
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Pending</p>
                    <p className={big}>{money(earnings.pending_centavos)}</p>
                    <p className="mt-1.5 text-caption text-ink-2">Not yet delivered and paid</p>
                </div>
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Units sold</p>
                    <p className={big}>{earnings.units}</p>
                </div>
                <div className={card}>
                    <p className="text-caption font-medium text-ink-2">Your share</p>
                    <p className={big}>{earnings.share_percent}%</p>
                    <p className="mt-1.5 text-caption text-ink-2">No commission, shipping excluded</p>
                </div>
            </div>
            <section aria-labelledby="lines-h" className="mt-6 min-w-0">
                <h2 id="lines-h" className="mb-2 text-body font-semibold">
                    Items
                </h2>
                <p className="sr-only" role="status">
                    {count} {count === 1 ? 'item' : 'items'} shown
                </p>
                <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                    <table className="w-full min-w-[640px] text-left text-small">
                        <caption className="sr-only">Itemized earnings</caption>
                        <thead>
                            <tr>
                                {['Order', 'Date', 'Bag', 'Qty', 'Line total', 'Earnings'].map((heading) => (
                                    <Th key={heading}>{heading}</Th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {count > 0 ? (
                                earnings.items.map((item, index) => (
                                    <tr key={index} className="hover:bg-page">
                                        <td className={`${td} font-mono font-semibold`}>
                                            <Link className="touch-link inline-block py-0.5 underline-offset-4 hover:underline" href={`/weaver/orders/${encodeURIComponent(item.order_number)}`}>
                                                {item.order_number}
                                            </Link>
                                        </td>
                                        <td className={`${td} tabular-nums`}>{item.created_at.slice(0, 10)}</td>
                                        <td className={td}>{item.name_snapshot}</td>
                                        <td className={`${td} tabular-nums`}>{item.qty}</td>
                                        <td className={`${td} tabular-nums`}>{money(item.line_total_centavos)}</td>
                                        <td className={td}>
                                            <BucketChip bucket={item.bucket} />
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={6} className="px-3 py-2.5 text-ink-2">
                                        {earnings.from || earnings.to ? (
                                            <>
                                                No sales in this period.{' '}
                                                <Link className="link" href="/weaver/earnings">
                                                    Show all periods
                                                </Link>
                                            </>
                                        ) : (
                                            'No sales yet. Sold bags appear here.'
                                        )}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </WeaverShell>
    );
}
