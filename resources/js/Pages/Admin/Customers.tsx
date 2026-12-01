import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { money, Pagination, StaffForm, td, Th } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Customer = { key: string; name: string; email: string; phone: string; orders: number; spent: number; last_order_at: string };

/** Customers, grouped by checkout email, with search. */
export default function Customers({ customers, q, total, page, pages }: { customers: Customer[]; q: string; total: number; page: number; pages: number }) {
    return (
        <StaffLayout title="Customers" activeNav="customers">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <h1 className="text-h2 font-semibold">Customers</h1>
                <StaffForm action="/admin/customers" method="get" role="search" className="flex flex-wrap items-end gap-3">
                    <div>
                        <label htmlFor="filter-q" className="field-label">
                            Find by email or name
                        </label>
                        <div className="relative">
                            <Icon name="search" size={20} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-2" />
                            <input id="filter-q" className="input pl-10" type="search" name="q" defaultValue={q} placeholder="e.g. maria@example.com" />
                        </div>
                    </div>
                    <button type="submit" className="btn btn--secondary">
                        Search
                    </button>
                </StaffForm>
            </div>
            <p className="sr-only" role="status">
                {total} {total === 1 ? 'customer' : 'customers'} found
            </p>
            <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                <table className="w-full min-w-[640px] text-left text-small">
                    <caption className="sr-only">Customers</caption>
                    <thead>
                        <tr>
                            {['Customer', 'Phone', 'Orders', 'Spent', 'Last order'].map((heading) => (
                                <Th key={heading}>{heading}</Th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {customers.length > 0 ? (
                            customers.map((customer) => (
                                <tr key={customer.key} className="hover:bg-page">
                                    <td className={td}>
                                        <Link className="touch-link font-semibold underline-offset-4 hover:underline" href={`/admin/customers/${customer.key}`}>
                                            {customer.name}
                                        </Link>
                                        <span className="block break-words text-caption text-ink-2">{customer.email}</span>
                                    </td>
                                    <td className={td}>{customer.phone}</td>
                                    <td className={`${td} tabular-nums`}>{customer.orders}</td>
                                    <td className={`${td} tabular-nums`}>{money(customer.spent)}</td>
                                    <td className={`${td} tabular-nums`}>{customer.last_order_at.slice(0, 10)}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={5} className="px-3 py-2.5 text-ink-2">
                                    {q ? (
                                        <>
                                            No customer matches “{q}”.{' '}
                                            <Link className="link" href="/admin/customers">
                                                Show all customers
                                            </Link>
                                        </>
                                    ) : (
                                        'No customers yet. They appear here after their first order.'
                                    )}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <Pagination base="/admin/customers" query={q ? { q } : {}} page={page} pages={pages} />
        </StaffLayout>
    );
}
