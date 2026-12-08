/*
 * Admin and weaver building blocks: fields, error summary, URL-driven
 * dialogs, pagination and uploads. Staff screens are English only. Forms are
 * plain <form>s with name= fields; StaffForm sends them with Inertia as form
 * data, so the controllers read them like any posted form.
 */
import { Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Icon from '@/components/Icon';
import { money as formatMoney } from '@/lib/format';
import { focusField } from '@/lib/focusField';

export const money = formatMoney;

export type Errors = Record<string, string>;
export type Flash = { type: 'success' | 'error'; message: string } | null;

/** Sends a form with Inertia: POST as form data (files included), GET as a query string. */
export function StaffForm({
    action,
    method = 'post',
    children,
    className,
    onChangeSubmit = false,
    ...rest
}: {
    action: string;
    method?: 'get' | 'post';
    children: ReactNode;
    className?: string;
    /** Filter forms apply on every change. */
    onChangeSubmit?: boolean;
} & Omit<React.FormHTMLAttributes<HTMLFormElement>, 'action' | 'method' | 'onSubmit' | 'onChange'>) {
    const [sending, setSending] = useState(false);
    const send = (form: HTMLFormElement) => {
        const data = new FormData(form);
        if (method === 'get') {
            const query: Record<string, string> = {};
            data.forEach((value, key) => {
                if (typeof value === 'string' && value !== '') {
                    query[key] = value;
                }
            });
            router.get(action, query, { preserveScroll: true, preserveState: true });
            return;
        }
        router.post(action, data, { preserveScroll: true, onStart: () => setSending(true), onFinish: () => setSending(false) });
    };
    return (
        <form
            method={method}
            action={action}
            noValidate
            className={className}
            aria-busy={sending || undefined}
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                if (!sending) {
                    send(event.currentTarget);
                }
            }}
            onChange={
                onChangeSubmit || method === 'get'
                    ? (event) => {
                          const target = event.target as HTMLElement;
                          const typed = target instanceof HTMLInputElement && (target.type === 'search' || target.type === 'text');
                          const cleared = method === 'get' && typed && target.value === '' && new URLSearchParams(window.location.search).get(target.name);
                          if (cleared || (onChangeSubmit && !typed && target.matches('select, input'))) {
                              send(event.currentTarget);
                          }
                      }
                    : undefined
            }
            {...rest}
        >
            {children}
        </form>
    );
}

export function FlashMessage({ flash }: { flash: Flash }) {
    if (!flash) {
        return null;
    }
    return flash.type === 'error' ? (
        <div className="mb-5 flex gap-3 rounded-control border px-4 py-3 bg-error-bg text-error border-error/30" role="alert">
            <Icon name="alert" size={20} className="mt-0.5 flex-none" />
            <p className="text-small font-medium">{flash.message}</p>
        </div>
    ) : (
        <div className="mb-5 flex gap-3 rounded-control border px-4 py-3 bg-success-bg text-success border-success/30" role="status">
            <Icon name="check" size={20} className="mt-0.5 flex-none" />
            <p className="text-small font-medium">{flash.message}</p>
        </div>
    );
}

export function AlertBox({ children }: { children: ReactNode }) {
    return (
        <div className="flex gap-3 rounded-control border px-4 py-3 bg-error-bg text-error border-error/30" role="alert">
            <Icon name="alert" size={20} className="mt-0.5 flex-none" />
            <p className="text-small font-medium">{children}</p>
        </div>
    );
}

const fieldId = (name: string) => `f-${name.replace(/_/g, '-')}`;

export function FieldError({ id, message }: { id: string; message?: string | null }) {
    if (!message) {
        return null;
    }
    return (
        <p id={`${id}-err`} className="mt-1.5 flex items-start gap-1.5 text-[13px] font-medium text-error">
            <Icon name="alert" size={16} className="mt-0.5 flex-none" />
            {message}
        </p>
    );
}

type FieldOptions = {
    className?: string;
    required?: boolean;
    optional?: boolean;
    hint?: ReactNode;
    textarea?: boolean;
    rows?: number;
    type?: string;
    inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
    autoComplete?: string;
    placeholder?: string;
    maxLength?: number;
    min?: number;
    max?: number;
    inputClassName?: string;
};

/** Labelled input or textarea with hint and inline error (ui.input). */
export function Field({ name, label, value, errors, ...opts }: { name: string; label: string; value: string | number | null | undefined; errors: Errors } & FieldOptions) {
    const id = fieldId(name);
    const described = [opts.hint !== undefined ? `${id}-hint` : '', errors[name] ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
    const common = {
        id,
        name,
        defaultValue: value ?? '',
        required: opts.required || undefined,
        'aria-required': opts.required || undefined,
        maxLength: opts.maxLength,
        'aria-invalid': errors[name] ? true : undefined,
        'aria-describedby': described,
    };
    return (
        <div className={opts.className ?? ''}>
            <label htmlFor={id} className="field-label">
                {label}
                {opts.required ? (
                    <span className="ml-1 text-error" aria-hidden="true">
                        *
                    </span>
                ) : opts.optional ? (
                    <span className="ml-1.5 font-normal text-ink-2">(optional)</span>
                ) : null}
            </label>
            {opts.textarea ? (
                <textarea rows={opts.rows ?? 3} className="input" {...common} />
            ) : (
                <div className="relative">
                    <input
                        className={`input${opts.inputClassName ? ` ${opts.inputClassName}` : ''}`}
                        type={opts.type ?? 'text'}
                        inputMode={opts.inputMode}
                        autoComplete={opts.autoComplete}
                        placeholder={opts.placeholder}
                        min={opts.min}
                        max={opts.max}
                        {...common}
                    />
                </div>
            )}
            {opts.hint !== undefined && (
                <p id={`${id}-hint`} className="field-hint">
                    {opts.hint}
                </p>
            )}
            <FieldError id={id} message={errors[name]} />
        </div>
    );
}

/** Labelled select with inline error (ui.select). */
export function SelectField({
    name,
    label,
    value,
    options,
    errors,
    className = '',
    required = false,
    placeholder,
}: {
    name: string;
    label: string;
    value: string | number | null | undefined;
    options: Record<string, string> | [string, string][];
    errors: Errors;
    className?: string;
    required?: boolean;
    placeholder?: string;
}) {
    const id = fieldId(name);
    const entries = Array.isArray(options) ? options : Object.entries(options);
    return (
        <div className={className}>
            <label htmlFor={id} className="field-label">
                {label}
                {required && (
                    <span className="ml-1 text-error" aria-hidden="true">
                        *
                    </span>
                )}
            </label>
            <select
                id={id}
                name={name}
                className="input"
                defaultValue={value === null || value === undefined ? '' : String(value)}
                required={required || undefined}
                aria-required={required || undefined}
                aria-invalid={errors[name] ? true : undefined}
                aria-describedby={errors[name] ? `${id}-err` : undefined}
            >
                {placeholder !== undefined && <option value="">{placeholder}</option>}
                {entries.map(([key, text]) => (
                    <option key={key} value={key}>
                        {text}
                    </option>
                ))}
            </select>
            <FieldError id={id} message={errors[name]} />
        </div>
    );
}

/** "Check the highlighted fields" summary linking to each invalid field. */
export function ErrorSummary({ errors }: { errors: Errors }) {
    const entries = Object.entries(errors);
    if (entries.length === 0) {
        return null;
    }
    return (
        <div className="flex gap-3 rounded-control border px-4 py-3 bg-error-bg text-error border-error/30" role="alert" data-error-summary>
            <Icon name="alert" size={20} className="mt-0.5 flex-none" />
            <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold">Check the highlighted fields</p>
                <ul className="mt-1 space-y-1 text-small">
                    {entries.map(([field, message]) => (
                        <li key={field}>
                            <a href={`#${fieldId(field)}`} className="underline underline-offset-2" onClick={(event) => focusField(event, fieldId(field))}>
                                {message}
                            </a>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

/** Newer / Page N of M / Older links (ui.pagination). */
export function Pagination({ base, query, page, pages }: { base: string; query: Record<string, string | number>; page: number; pages: number }) {
    if (pages <= 1) {
        return null;
    }
    const href = (target: number) => `${base}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(query).map(([k, v]) => [k, String(v)])), page: String(target) })}`;
    return (
        <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
            {page > 1 ? (
                <Link className="btn btn--secondary btn--sm" href={href(page - 1)}>
                    <Icon name="chevron-left" size={18} />
                    <span>Newer</span>
                </Link>
            ) : (
                <span />
            )}
            <p className="text-small text-ink-2">
                Page {page} of {pages}
            </p>
            {page < pages ? (
                <Link className="btn btn--secondary btn--sm" href={href(page + 1)}>
                    <span>Older</span>
                    <Icon name="chevron-right" size={18} />
                </Link>
            ) : (
                <span />
            )}
        </nav>
    );
}

/**
 * URL-driven modal (each dialog has its own address): brown
 * scrim, focus moves to the first invalid or first field, Tab stays inside,
 * Esc and the scrim go to closeHref.
 */
export function Dialog({
    id,
    title,
    description,
    closeHref,
    wide = false,
    form,
    flash,
    children,
    footer,
}: {
    id: string;
    title: string;
    description?: string | null;
    closeHref: string;
    wide?: boolean;
    form?: { action: string; method?: 'get' | 'post' };
    flash?: Flash;
    children?: ReactNode;
    footer: ReactNode;
}) {
    const panel = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const root = document.documentElement;
        root.style.overflow = 'hidden';
        const el = panel.current;
        const initial =
            el?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
            el?.querySelector<HTMLElement>('.flex-1 input:not([type="hidden"]), .flex-1 select, .flex-1 textarea') ??
            el?.querySelector<HTMLElement>('[data-dialog-close]');
        initial?.focus();
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                router.visit(closeHref, { preserveScroll: true });
                return;
            }
            if (event.key !== 'Tab' || !el) {
                return;
            }
            const items = Array.from(
                el.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'),
            ).filter((item) => item.getClientRects().length > 0);
            if (items.length === 0) {
                return;
            }
            const first = items[0];
            const last = items[items.length - 1];
            if (!el.contains(document.activeElement)) {
                event.preventDefault();
                first.focus();
            } else if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => {
            root.style.overflow = '';
            document.removeEventListener('keydown', onKey);
        };
    }, [closeHref]);

    const body = (
        <>
            {(children || flash) && (
                <div className="flex-1 overflow-auto px-5 py-4">
                    <FlashMessage flash={flash ?? null} />
                    {children}
                </div>
            )}
            <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-page px-5 py-3">{footer}</div>
        </>
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" data-admin-dialog>
            <Link href={closeHref} preserveScroll className="anim-fade absolute inset-0 bg-brown-900/45" aria-hidden="true" tabIndex={-1} />
            <div
                ref={panel}
                role="dialog"
                aria-modal="true"
                aria-labelledby={`${id}-t`}
                aria-describedby={description ? `${id}-d` : undefined}
                className={`anim-fade-up relative flex max-h-full w-full flex-col overflow-hidden rounded-panel bg-surface shadow-overlay ${wide ? 'max-w-[520px]' : 'max-w-[420px]'}`}
            >
                <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
                    <div>
                        <h2 id={`${id}-t`} className="text-h3 font-semibold">
                            {title}
                        </h2>
                        {description && (
                            <p id={`${id}-d`} className="mt-1 text-small text-ink-2">
                                {description}
                            </p>
                        )}
                    </div>
                    <Link href={closeHref} preserveScroll aria-label="Close dialog" title="Close dialog" className="icon-btn relative -mt-1.5 -mr-2" data-dialog-close>
                        <Icon name="close" />
                    </Link>
                </div>
                {form ? (
                    <StaffForm action={form.action} method={form.method} className="flex min-h-0 flex-1 flex-col">
                        {body}
                    </StaffForm>
                ) : (
                    body
                )}
            </div>
        </div>
    );
}

/** File chooser label that names the chosen image and warns above 2 MB. */
export function FileInput({ name, label, hint, error, accept = 'image/jpeg,image/png,image/webp', id }: { name: string; label: string; hint: string; error?: string; accept?: string; id: string }) {
    const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
    return (
        <div>
            <span id={`${id}-label`} className="field-label">
                {label}
            </span>
            <div className="flex flex-wrap items-center gap-3">
                <label className="btn btn--secondary btn--sm">
                    <Icon name="upload" size={18} />
                    <span>Choose image</span>
                    <input
                        type="file"
                        name={name}
                        id={id}
                        accept={accept}
                        className="sr-only"
                        aria-labelledby={`${id}-label`}
                        aria-describedby={`${id}-hint${error ? ` ${id}-err` : ''}`}
                        aria-invalid={error ? true : undefined}
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (!file) {
                                setNote(null);
                            } else if (file.size > 2 * 1024 * 1024) {
                                setNote({ text: `${file.name} is larger than 2 MB — choose a smaller image.`, error: true });
                            } else {
                                setNote({ text: `Selected: ${file.name}`, error: false });
                            }
                        }}
                    />
                </label>
                <span id={`${id}-hint`} className={`text-caption ${note?.error ? 'text-error' : 'text-ink-2'}`}>
                    {note ? note.text : hint}
                </span>
            </div>
            <FieldError id={id} message={error} />
        </div>
    );
}

/** Password input with a Show/Hide toggle. */
export function PasswordInput({ id, name, invalid, autoFocus, autoComplete }: { id: string; name: string; invalid?: boolean; autoFocus?: boolean; autoComplete: string }) {
    const [shown, setShown] = useState(false);
    return (
        <div className="relative">
            <input
                id={id}
                name={name}
                type={shown ? 'text' : 'password'}
                className="input pr-20"
                autoComplete={autoComplete}
                required
                aria-required="true"
                aria-invalid={invalid || undefined}
                autoFocus={autoFocus}
            />
            <button
                type="button"
                aria-controls={id}
                aria-pressed={shown}
                onClick={() => setShown(!shown)}
                className="absolute top-1/2 right-1 h-9 -translate-y-1/2 rounded-sm px-3 text-[13px] font-semibold text-ink underline underline-offset-2"
            >
                {shown ? 'Hide' : 'Show'}
                <span className="sr-only"> password</span>
            </button>
        </div>
    );
}

/** A table header cell in the admin style. */
export function Th({ children, right = false }: { children?: ReactNode; right?: boolean }) {
    return (
        <th scope="col" className={`border-b border-line bg-page px-3 py-2.5 ${right ? 'text-right' : 'text-caption font-semibold tracking-wide text-ink-2 uppercase'}`}>
            {children}
        </th>
    );
}

export const td = 'border-b border-line px-3 py-2.5 align-middle';
