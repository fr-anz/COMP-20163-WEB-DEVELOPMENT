import { Fragment } from 'react';
import { usePage } from '@inertiajs/react';
import type { SharedProps } from '@/types';

export type Params = Record<string, string | number>;

/** Fills {name} placeholders, like the PHP Translator. */
function fill(text: string, params?: Params): string {
    if (!params) {
        return text;
    }
    return text.replace(/\{(\w+)\}/g, (match, name: string) =>
        Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
    );
}

/**
 * The active language's strings (R33). `t('cart.added', { name })` returns
 * the text; `tn('shell.items', 3)` picks `.one` or `.other`. A missing key
 * shows the key itself, as the PHP Translator does.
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
 * contains a link or markup (the Slim app's t_html). Text stays escaped.
 */
export function withElements(text: string, elements: Record<string, React.ReactNode>): React.ReactNode[] {
    return text.split(/(\{\w+\})/g).map((part, index) => {
        const name = part.match(/^\{(\w+)\}$/)?.[1];
        return name && name in elements ? <Fragment key={index}>{elements[name]}</Fragment> : part;
    });
}
