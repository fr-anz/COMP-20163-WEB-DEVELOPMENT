import { Fragment } from 'react';
import { usePage } from '@inertiajs/react';
import type { SharedProps } from '@/types';

export type Params = Record<string, string | number>;

/** Fills :name placeholders, as Laravel's __() does on the server. */
function fill(text: string, params?: Params): string {
    if (!params) {
        return text;
    }
    return text.replace(/:([a-z_]\w*)/gi, (match, name: string) =>
        Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
    );
}

/**
 * The active language's strings (R33), from lang/<locale>.json.
 * `t('cart.added', { name })` returns the text; `tn('shell.items', 3)` picks
 * `.one` or `.other`. A missing key shows the key itself.
 */
export function useT() {
    const { translations, locale } = usePage<SharedProps>().props;

    const t = (key: string, params?: Params): string => fill(translations[key] ?? key, params);
    const tn = (key: string, count: number, params?: Params): string =>
        t(`${key}.${count === 1 ? 'one' : 'other'}`, { count, ...params });

    return { t, tn, locale };
}

/**
 * A translated string with React elements in its placeholders, for text that
 * contains a link or markup. Text stays escaped.
 */
export function withElements(text: string, elements: Record<string, React.ReactNode>): React.ReactNode[] {
    return text.split(/(:[a-z_]\w*)/gi).map((part, index) => {
        const name = part.match(/^:([a-z_]\w*)$/i)?.[1];
        return name && name in elements ? <Fragment key={index}>{elements[name]}</Fragment> : part;
    });
}
