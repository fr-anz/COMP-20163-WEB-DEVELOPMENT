import { router, usePage } from '@inertiajs/react';
import { useT } from '@/lib/i18n';

/**
 * EN | FIL control (R33): two buttons with text labels (no flags);
 * aria-pressed marks the active language. Posts to /lang, which remembers the
 * choice and returns to this page.
 */
export default function LanguageSwitch() {
    const { t, locale } = useT();
    const { url } = usePage();

    const choose = (code: 'en' | 'fil') => {
        router.post('/lang', { lang: code, return: url }, { preserveScroll: true });
    };

    return (
        <div role="group" aria-label={t('lang.label')} className="inline-flex rounded-control border-[1.5px] border-line-strong bg-raised p-0.5">
            {(['en', 'fil'] as const).map((code) => {
                const active = locale === code;
                return (
                    <button
                        key={code}
                        type="button"
                        lang={code}
                        aria-pressed={active}
                        title={t(`lang.name.${code}`)}
                        onClick={() => choose(code)}
                        className={`touch-target flex h-9 items-center rounded-[4px] px-2.5 text-caption font-semibold ${active ? 'bg-ink text-inverse' : 'text-ink hover:bg-inset'}`}
                    >
                        <span aria-hidden="true">{t(`lang.short.${code}`)}</span>
                        <span className="sr-only">{t(`lang.name.${code}`)}</span>
                    </button>
                );
            })}
        </div>
    );
}
