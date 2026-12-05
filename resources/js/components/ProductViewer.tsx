import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import Icon from '@/components/Icon';
import { useT } from '@/lib/i18n';
import { useMediaQuery } from '@/lib/useMediaQuery';
import type { BagViewer } from '@/viewer/viewer3d';

export type ViewMode = 'photos' | '3d';
type ViewerState = 'loading' | 'ready' | 'error' | 'webgl-unavailable';

/** Must match the desktop breakpoint in app.css (900px = 56.25em). */
export const WIDE_QUERY = '(min-width: 56.25em)';
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const LOAD_TIMEOUT_MS = 10000;
const BUTTON_STEP = 0.785398; // 45°
const KEY_STEPS: Record<string, [number, number, string]> = {
    ArrowLeft: [-0.523599, 0, 'viewer.rotated_left'],
    ArrowRight: [0.523599, 0, 'viewer.rotated_right'],
    ArrowUp: [0, 0.261799, 'viewer.tilted_up'],
    ArrowDown: [0, -0.261799, 'viewer.tilted_down'],
};

type Props = {
    slug: string;
    name: string;
    fallbackImage: string;
    mode: ViewMode;
    /** Back to photos when the phone-width dialog closes (Esc, ×, "Images instead"). */
    onPhotos: () => void;
    /** Where focus returns when the dialog closes. */
    returnFocus: () => void;
};

let viewerModule: Promise<typeof import('@/viewer/viewer3d')> | null = null;

/**
 * The product's 3D bag (R3–R5): loads the config and the
 * Three.js viewer in the background, then offers orbit, rotate buttons,
 * arrow keys, pause/start auto-rotation, reset and Peek inside. From 900px it
 * sits in the page; below that it opens as a fullscreen dialog. One canvas
 * holder is kept for the page's lifetime and moved between the two places,
 * so the renderer is never created twice. Without WebGL the product image
 * is shown with a note (R27).
 */
export default function ProductViewer({ slug, name, fallbackImage, mode, onPhotos, returnFocus }: Props) {
    const { t } = useT();
    const wide = useMediaQuery(WIDE_QUERY);
    const reduced = useMediaQuery(REDUCED_QUERY);
    const [state, setState] = useState<ViewerState>('loading');
    const [inside, setInside] = useState(false);
    const [autoRotate, setAutoRotate] = useState(true);
    const [status, setStatus] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [pageVisible, setPageVisible] = useState(true);

    const viewer = useRef<BagViewer | null>(null);
    const holder = useRef<HTMLDivElement | null>(null);
    const dialog = useRef<HTMLDialogElement>(null);
    const closeButton = useRef<HTMLButtonElement>(null);
    const moduleFailed = useRef(false);
    const insideRef = useRef(inside);
    insideRef.current = inside;

    const inDialog = mode === '3d' && !wide;

    // The canvas holder: created once, appended to whichever slot is shown.
    if (holder.current === null && typeof document !== 'undefined') {
        holder.current = document.createElement('div');
        holder.current.className = 'h-full w-full';
    }
    const slot = useCallback((element: HTMLDivElement | null) => {
        if (element && holder.current && holder.current.parentElement !== element) {
            element.appendChild(holder.current);
        }
    }, []);

    // Load the config and the viewer module (again on retry or bfcache restore).
    useEffect(() => {
        const container = holder.current;
        if (!container) {
            return;
        }
        let cancelled = false;
        setState('loading');
        setStatus(t('viewer.loading'));
        moduleFailed.current = false;
        viewerModule ??= import('@/viewer/viewer3d').catch((error) => {
            viewerModule = null;
            moduleFailed.current = true;
            throw error;
        });
        const controller = new AbortController();
        const config = fetch(`/api/product/${encodeURIComponent(slug)}/3d`, { cache: 'no-store', signal: controller.signal }).then((response) => {
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            return response.json();
        });
        let timer = 0;
        const deadline = new Promise<never>((_, reject) => {
            timer = window.setTimeout(() => {
                controller.abort();
                reject(new Error('Viewer loading timed out'));
            }, LOAD_TIMEOUT_MS);
        });

        const load = Promise.all([config, viewerModule]).then(([bagConfig, module]) =>
            module.BagViewer.create(container, bagConfig, {
                exterior: t('viewer.canvas_exterior'),
                interior: t('viewer.canvas_interior'),
            }, controller.signal),
        );
        Promise.race([load, deadline])
            .then((instance) => {
                if (cancelled) {
                    instance.dispose();
                    return;
                }
                instance.addEventListener('viewchange', (event) => {
                    setInside(event.inside);
                    setStatus(t(event.inside ? 'viewer.interior' : 'viewer.exterior'));
                });
                instance.setAutoRotate(autoRotate);
                // A retry keeps the interior view the shopper was in.
                if (insideRef.current) {
                    instance.setInside(true, { animate: false });
                }
                viewer.current = instance;
                setState('ready');
                setStatus(t(insideRef.current ? 'viewer.ready_interior' : 'viewer.ready_exterior'));
                // Measured from navigation start (N1).
                performance.mark?.('habi-viewer-ready');
            })
            .catch((error: Error) => {
                if (cancelled) {
                    return;
                }
                if (error?.name === 'WebGLUnavailableError') {
                    const image = document.createElement('img');
                    image.src = fallbackImage;
                    image.alt = name;
                    image.className = 'viewer__fallback-img';
                    container.replaceChildren(...(fallbackImage ? [image] : []));
                    setState('webgl-unavailable');
                    setStatus(t('viewer.unavailable'));
                } else {
                    setState('error');
                    setStatus('');
                }
            })
            .finally(() => window.clearTimeout(timer));

        return () => {
            cancelled = true;
            controller.abort();
            window.clearTimeout(timer);
            viewer.current?.dispose();
            viewer.current = null;
        };
        // The viewer is built once per product and attempt; labels follow the language at build time.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slug, attempt]);

    // A page restored from the back/forward cache rebuilds its viewer.
    useEffect(() => {
        const onPageShow = (event: PageTransitionEvent) => event.persisted && setAttempt((n) => n + 1);
        const onVisibility = () => setPageVisible(!document.hidden);
        window.addEventListener('pageshow', onPageShow);
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            window.removeEventListener('pageshow', onPageShow);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, []);

    // Render only while visible: 3D mode, shown inline or in the open dialog, tab visible.
    useEffect(() => {
        viewer.current?.setActive(mode === '3d' && pageVisible && state === 'ready');
    }, [mode, wide, pageVisible, state]);

    // The phone-width dialog follows the mode.
    useEffect(() => {
        const element = dialog.current;
        if (!element) {
            return;
        }
        if (inDialog && !element.open) {
            element.showModal();
        } else if (!inDialog && element.open) {
            element.close();
        }
    }, [inDialog]);

    useEffect(() => {
        const element = dialog.current;
        if (!element) {
            return;
        }
        const onClose = () => {
            if (!window.matchMedia(WIDE_QUERY).matches) {
                onPhotos();
                returnFocus();
            }
        };
        element.addEventListener('close', onClose);
        return () => element.removeEventListener('close', onClose);
    }, [onPhotos, returnFocus]);

    const running = autoRotate && !reduced && !inside;
    const pauseLabel = t(reduced ? 'viewer.rotation_reduced' : inside ? 'viewer.rotation_inside' : running ? 'viewer.pause' : 'viewer.start');
    const note = inside ? t('viewer.note_inside') : reduced ? t('viewer.note_reduced') : '';
    const ready = state === 'ready';

    const rotate = (yaw: number) => {
        viewer.current?.rotate(yaw, 0);
        setStatus(t(yaw < 0 ? 'viewer.rotated_left' : 'viewer.rotated_right'));
    };
    const togglePause = () => {
        if (!viewer.current || (reduced && !autoRotate)) {
            return;
        }
        viewer.current.setAutoRotate(!autoRotate);
        setAutoRotate(!autoRotate);
    };
    const onStageKey = (event: KeyboardEvent<HTMLDivElement>) => {
        const step = KEY_STEPS[event.key];
        if (!step || !viewer.current) {
            return;
        }
        event.preventDefault();
        viewer.current.rotate(step[0], step[1]);
        setStatus(t(step[2]));
    };
    const peek = (event: MouseEvent<HTMLButtonElement>) => {
        // Keyboard activation (detail 0) and reduced motion switch instantly.
        viewer.current?.setInside(!viewer.current.isInside, { animate: event.detail !== 0 });
    };
    const retry = () => {
        returnFocus();
        if (moduleFailed.current) {
            window.location.reload();
        } else {
            setAttempt((n) => n + 1);
        }
    };
    const trapTab = (event: KeyboardEvent<HTMLDialogElement>) => {
        if (event.key !== 'Tab' || !dialog.current) {
            return;
        }
        const buttons = Array.from(dialog.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')).filter((button) => button.getClientRects().length > 0);
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
        }
    };

    const box = (
        <div className="viewer relative" hidden={mode !== '3d'}>
            <div
                className="relative aspect-[4/5] select-none overflow-hidden rounded-panel border border-line @min-[900px]:aspect-[5/5]"
                style={{ background: 'radial-gradient(120% 80% at 50% 30%, #FFFCF6 0%, #F3ECDF 60%, #E8DECC 100%)' }}
            >
                <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5">
                    {inside && ready && <span className="chip bg-info-bg text-info">{t('viewer.interior')}</span>}
                </div>
                <p className="viewer__status sr-only" role="status" aria-live="polite">
                    {status}
                </p>

                {state === 'loading' && (
                    <div className="absolute inset-0 grid place-items-center">
                        <div role="status" className="flex flex-col items-center gap-3">
                            <div className="flex h-8 w-16 flex-col justify-between" aria-hidden="true">
                                <span className="block h-1.5 origin-left rounded-sm bg-action" style={{ animation: 'habi-weave-load 1.2s 0s var(--ease-weave) infinite' }} />
                                <span className="block h-1.5 origin-left rounded-sm bg-yellow-400" style={{ animation: 'habi-weave-load 1.2s 0.15s var(--ease-weave) infinite' }} />
                                <span className="block h-1.5 origin-left rounded-sm bg-green-700" style={{ animation: 'habi-weave-load 1.2s 0.3s var(--ease-weave) infinite' }} />
                            </div>
                            <span className="text-small text-ink-2">{t('viewer.preparing')}</span>
                        </div>
                    </div>
                )}

                {state === 'error' && (
                    <div className="absolute inset-0 grid place-items-center p-6 text-center" role="alert">
                        <div className="max-w-xs">
                            <span className="mx-auto block text-error">
                                <Icon name="alert" />
                            </span>
                            <p className="mt-2 font-semibold">{t('viewer.error_title')}</p>
                            <p className="mt-1 text-small text-ink-2">{t('viewer.error_body')}</p>
                            <button type="button" className="btn btn--secondary mt-4" onClick={retry}>
                                <Icon name="rotate" />
                                {t('viewer.retry')}
                            </button>
                        </div>
                    </div>
                )}

                {state === 'webgl-unavailable' && (
                    <div className="absolute inset-0 grid place-items-center p-6 text-center">
                        <div className="max-w-xs rounded-panel border border-line bg-surface p-6 shadow-popover">
                            <span className="mx-auto block text-ink-2">
                                <Icon name="image" />
                            </span>
                            <p className="mt-2 font-semibold">{t('viewer.nowebgl_title')}</p>
                            <p className="mt-1 text-small text-ink-2">{t('viewer.nowebgl_body')}</p>
                            <button type="button" className="btn btn--secondary mt-4" onClick={onPhotos}>
                                <Icon name="image" />
                                {t('viewer.images_instead')}
                            </button>
                        </div>
                    </div>
                )}

                <div
                    className="viewer__stage absolute inset-0 cursor-grab touch-none active:cursor-grabbing focus-visible:outline-offset-[-4px]"
                    tabIndex={0}
                    role="img"
                    aria-roledescription={t('viewer.roledescription')}
                    aria-label={t(inside ? 'viewer.stage_interior' : 'viewer.stage_exterior', { name })}
                    onKeyDown={onStageKey}
                >
                    <div className="viewer__holder h-full w-full" ref={slot} />
                </div>

                <div className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2">
                    {ready && (
                        <div className="viewer__controls flex items-center gap-1 rounded-control border border-line bg-surface/95 p-1 shadow-popover">
                            <button type="button" className="icon-btn relative" aria-label={t('viewer.rotate_left')} title={t('viewer.rotate_left')} onClick={() => rotate(-BUTTON_STEP)}>
                                <Icon name="arrow-left" />
                            </button>
                            <button type="button" className="icon-btn relative" aria-label={t('viewer.rotate_right')} title={t('viewer.rotate_right')} onClick={() => rotate(BUTTON_STEP)}>
                                <Icon name="arrow-right" />
                            </button>
                            <button
                                type="button"
                                className="icon-btn relative"
                                aria-pressed={running}
                                aria-label={pauseLabel}
                                title={pauseLabel}
                                disabled={reduced || inside}
                                onClick={togglePause}
                            >
                                <Icon name={running ? 'pause' : 'play'} />
                            </button>
                            <button
                                type="button"
                                className="icon-btn relative"
                                aria-label={t('viewer.reset')}
                                title={t('viewer.reset')}
                                onClick={() => {
                                    viewer.current?.reset();
                                    setStatus(t('viewer.reset_done'));
                                }}
                            >
                                <Icon name="reset" />
                            </button>
                        </div>
                    )}
                    {ready && (
                        <button type="button" className="btn btn--secondary btn--sm shadow-popover" aria-pressed={inside} onClick={peek}>
                            <Icon name={inside ? 'arrow-up' : 'eye'} size={18} />
                            <span>{t(inside ? 'viewer.outside' : 'viewer.peek')}</span>
                        </button>
                    )}
                </div>
            </div>
            {/* In the dialog the note box is always present so the stage does not jump. */}
            <p className="viewer__note mt-2 text-caption text-ink-2" hidden={note === '' && !inDialog}>
                {note}
            </p>
        </div>
    );

    return (
        <>
            {!inDialog && box}
            <dialog
                ref={dialog}
                className="anim-fade-up relative m-auto flex h-full max-h-full w-full max-w-none flex-col overflow-hidden rounded-none bg-surface p-0 shadow-overlay"
                aria-labelledby="viewer-dialog-title"
                onKeyDown={trapTab}
            >
                <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
                    <div>
                        <h2 className="text-h3 font-semibold" id="viewer-dialog-title">
                            {t('viewer.dialog_title', { name })}
                        </h2>
                    </div>
                    <button ref={closeButton} type="button" className="icon-btn relative -mt-1.5 -mr-2" aria-label={t('viewer.close_dialog')} onClick={() => dialog.current?.close()} autoFocus>
                        <Icon name="close" />
                    </button>
                </div>
                <div className="flex-1 overflow-auto p-0">{inDialog && box}</div>
            </dialog>
        </>
    );
}
