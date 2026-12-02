import type { Weaver } from '@/types';

/** The weaver's photo, else the material artwork for their first fiber. */
export default function WeaverPortrait({ weaver, fiberArt, eager = false }: { weaver: Weaver; fiberArt: Record<string, string>; eager?: boolean }) {
    const firstFiber = (weaver.fibers.split(',')[0] ?? '').trim().toLowerCase();
    const portrait = weaver.photo_path || `/assets/img/reference/material-${fiberArt[firstFiber] ?? 'fiber'}.svg`;
    return (
        <div className="relative aspect-[4/5] overflow-hidden rounded-panel border border-line bg-[#F3EEE4]">
            <img
                src={portrait}
                alt=""
                className="block h-full w-full object-cover"
                width="480"
                height="600"
                {...(eager ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
                decoding="async"
            />
        </div>
    );
}
