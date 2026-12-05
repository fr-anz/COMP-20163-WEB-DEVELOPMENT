import type { Weaver } from '@/types';

/** The weaver's own photo, else one of the six v3 portrait photos chosen by id. */
export function weaverPhoto(weaver: Pick<Weaver, 'id' | 'photo_path'>): string {
    return weaver.photo_path || `/assets/img/v3/weaver-portrait-${((((weaver.id - 1) % 6) + 6) % 6) + 1}.webp`;
}
