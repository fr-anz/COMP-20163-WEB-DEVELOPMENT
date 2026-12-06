import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { weaverPhoto } from '@/components/WeaverPortrait';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { useT } from '@/lib/i18n';
import type { Meta, Weaver } from '@/types';

const IMG = '/assets/img/v3';

/** First sentence of a weaver's story, shown as their line on the card. */
const firstLine = (story: string) => (story.split(/\n+/)[0] ?? '').match(/^.*?[.!?](\s|$)/)?.[0].trim() ?? story.trim();

/** Meet the Weavers (R30), Figma HABI v3: intro, profile grid and a closing band that leads to the collection. */
export default function Weavers({ meta, weavers }: { meta: Meta; weavers: Weaver[] }) {
    const { t, tn } = useT();

    return (
        <StorefrontLayout meta={meta} activeNav="weavers">
            <div className="v3 v3-page">
                <section className="v3-intro" aria-labelledby="weavers-h">
                    <div className="v3-intro__text">
                        <h1 id="weavers-h" className="v3-intro__title v3-gradient-text--diagonal">
                            {t('weavers.title')}
                        </h1>
                        <p className="v3-intro__lead">{t('weavers.lead')}</p>
                        <div className="v3-intro__actions">
                            <Link prefetch href="/products" className="v3-pill v3-pill--sm">
                                {t('weavers.explore')}
                            </Link>
                            <Link prefetch href="/journal" className="v3-pill v3-pill--sm v3-pill--light">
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
                                const line = firstLine(weaver.story);
                                return (
                                    <li key={weaver.id} className="v3-profile">
                                        <span className={`v3-profile__frame${weaver.photo_path ? ' is-custom' : ''}`}>
                                            <img
                                                className="v3-profile__photo"
                                                src={weaverPhoto(weaver)}
                                                alt=""
                                                width="384"
                                                height="336"
                                                loading={index < 3 ? 'eager' : 'lazy'}
                                                decoding="async"
                                            />
                                        </span>
                                        <h3 className="v3-profile__name">{weaver.display_name}</h3>
                                        {place !== '' && <p className="v3-profile__place">{place}</p>}
                                        {line !== '' && <p className="v3-profile__line">“{line}”</p>}
                                        <Link prefetch href={`/weavers/${encodeURIComponent(weaver.slug)}`} className="v3-read-link v3-profile__link" aria-label={t('weavers.read_story_of', { name: weaver.display_name })}>
                                            <span>{t('weavers.read_story')}</span> <Icon name="arrow-right" size={16} />
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="v3-hands__lead">{t('weavers.empty')}</p>
                    )}
                </section>

                <section className="v3-quote" aria-labelledby="closing-h">
                    <div className="v3-quote__inner">
                        <h2 id="closing-h" className="v3-quote__text">
                            {t('weavers.closing_heading')}
                        </h2>
                        <p className="v3-quote__lead">{t('weavers.closing_lead')}</p>
                        <Link prefetch href="/products" className="v3-pill v3-pill--light">
                            {t('home.shop')}
                        </Link>
                    </div>
                </section>
            </div>
        </StorefrontLayout>
    );
}
