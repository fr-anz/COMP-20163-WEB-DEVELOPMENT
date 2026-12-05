import { router, usePage } from '@inertiajs/react';
import { useT } from '@/lib/i18n';

/**
 * EN | FIL control (R33): the v3 outlined capsule, two text buttons (no flags);
 * aria-pressed marks the active language. Posts to /lang, which remembers the
 * choice and returns to this page.
 */
export default function LanguageSwitch() {
    const { t, locale } = useT();
    const { url } = usePage();

    const choose = (code: 'en' | 'fil') => {
        if (code === locale) {
            return;
        }
        router.post('/lang', { lang: code, return: url }, { preserveScroll: true });
    };

    return (
        <div role="group" aria-label={t('lang.label')} className="v3-lang">
            {(['en', 'fil'] as const).map((code, index) => {
                const active = locale === code;
                return (
                    <span key={code} className="contents">
                        {index > 0 && (
                            <span className="v3-lang__sep" aria-hidden="true">
                                |
                            </span>
                        )}
                        <button type="button" lang={code} aria-pressed={active} title={t(`lang.name.${code}`)} onClick={() => choose(code)}>
                            <span aria-hidden="true">{t(`lang.short.${code}`)}</span>
                            <span className="sr-only">{t(`lang.name.${code}`)}</span>
                        </button>
                    </span>
                );
            })}
        </div>
    );
}
