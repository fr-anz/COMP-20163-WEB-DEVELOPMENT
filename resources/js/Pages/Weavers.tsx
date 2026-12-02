import { Link } from '@inertiajs/react';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { fiberList } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Meta, Weaver } from '@/types';

const IMG = '/assets/img/v3';

/** First sentence of a weaver's story, shown as their line on the card. */
const firstLine = (story: string) => (story.split(/\n+/)[0] ?? '').match(/^.*?[.!?](\s|$)/)?.[0].trim() ?? story.trim();

/** Meet the Weavers (R30), Figma HABI v3: intro, profile grid, a quote band and the way back to the collection. */
export default function Weavers({ meta, weavers }: { meta: Meta; weavers: Weaver[]; fiberArt: Record<string, string> }) {
    const { t, tn } = useT();
    const quoted = weavers.find((weaver) => weaver.story.trim() !== '');

    return (
        <StorefrontLayout meta={meta} activeNav="weavers">
            <div className="v3 v3-page">
                <section className="v3-intro" aria-labelledby="weavers-h">
                    <div className="v3-intro__text">
                        <p className="v3-eyebrow">{t('weavers.eyebrow')}</p>
                        <h1 id="weavers-h" className="v3-intro__title v3-gradient-text--diagonal">
                            {t('weavers.title')}
                        </h1>
                        <p className="v3-intro__lead">{t('weavers.lead')}</p>
                        <div className="v3-intro__actions">
                            <Link href="/products" className="v3-pill v3-pill--sm">
                                {t('weavers.explore')}
                            </Link>
                            <Link href="/journal" className="v3-pill v3-pill--sm v3-pill--light">
                                {t('weavers.read_journal')}
                            </Link>
                        </div>
                    </div>
                    <img className="v3-intro__art" src={`${IMG}/texture-orange-3.webp`} alt="" aria-hidden="true" />
                </section>

                <section className="v3-hands" aria-labelledby="hands-h">
                    <div className="v3-hands__head">
                        <h2 id="hands-h" className="v3-hands__title v3-gradient-text--diagonal">
                            {t('weavers.hands_heading')}
                        </h2>
                        <p className="v3-hands__lead">{tn('weavers.hands_lead', weavers.length)}</p>
                    </div>

                    {weavers.length > 0 ? (
                        <ul className="v3-profiles">
                            {weavers.map((weaver, index) => {
                                const place = [weaver.community, weaver.region].filter((v) => v !== '').join(', ');
                                const fibers = fiberList(weaver.fibers).split(', ').filter((v) => v !== '');
                                const line = firstLine(weaver.story);
                                return (
                                    <li key={weaver.id} className="v3-profile">
                                        <img
                                            className="v3-profile__photo"
                                            src={weaver.photo_path || `${IMG}/weaver-portrait-${(index % 6) + 1}.webp`}
                                            alt=""
                                            width="384"
                                            height="336"
                                            loading={index < 3 ? 'eager' : 'lazy'}
                                            decoding="async"
                                        />
                                        <h3 className="v3-profile__name">{weaver.display_name}</h3>
                                        {place !== '' && <p className="v3-profile__place">{place}</p>}
                                        {line !== '' && <p className="v3-profile__line">“{line}”</p>}
                                        {fibers.length > 0 && (
                                            <ul className="v3-profile__fibers" aria-label={t('weavers.fibers')}>
                                                {fibers.map((fiber) => (
                                                    <li key={fiber} className="v3-chip">
                                                        {fiber}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                        <Link href={`/weavers/${encodeURIComponent(weaver.slug)}`} className="v3-text-link v3-profile__link" aria-label={t('weavers.read_story_of', { name: weaver.display_name })}>
                                            {t('weavers.read_story')}
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="v3-hands__lead">{t('weavers.empty')}</p>
                    )}
                </section>

                {quoted && (
                    <figure className="v3-quote">
                        <blockquote className="v3-quote__text">“{firstLine(quoted.story)}”</blockquote>
                        <figcaption className="v3-quote__by">
                            <strong>{quoted.display_name}</strong>
                            <span aria-hidden="true" className="v3-quote__rule" />
                            <span>{[fiberList(quoted.fibers), [quoted.community, quoted.region].filter((v) => v !== '').join(', ')].filter((v) => v !== '').join(' · ')}</span>
                        </figcaption>
                    </figure>
                )}

                <section className="v3-closing" aria-labelledby="closing-h">
                    <h2 id="closing-h" className="v3-closing__title v3-gradient-text">
                        {t('weavers.closing_heading')}
                    </h2>
                    <p className="v3-closing__lead">{t('weavers.closing_lead')}</p>
                    <Link href="/products" className="v3-pill">
                        {t('home.shop')}
                    </Link>
                </section>
            </div>
        </StorefrontLayout>
    );
}
