import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { useT } from '@/lib/i18n';

type Source = { title: string; url: string };
type Message = { role: 'user' | 'assistant'; text: string; sources?: Source[]; error?: boolean };

/** Matches ChatController::MAX_QUESTION. */
const MAX_QUESTION = 500;

// The storefront layout remounts on every Inertia visit; the conversation
// shown (the server keeps its own copy in the session) survives that here.
let saved: { open: boolean; messages: Message[] } = { open: false, messages: [] };

function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : '';
}

async function post(url: string, body?: unknown): Promise<Response> {
    return fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrfToken() },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
}

/**
 * Shop chatbot (R45): a launcher button fixed to the bottom corner and a
 * non-modal panel with the conversation, answered by POST /api/chat. Replies
 * link to the catalog pages they drew on. Esc or the close button hides the
 * panel and returns focus to the launcher.
 */
export default function ChatWidget() {
    const { t } = useT();
    const panelId = useId();
    const titleId = useId();
    const [open, setOpen] = useState(saved.open);
    const [messages, setMessages] = useState<Message[]>(saved.messages);
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const launcher = useRef<HTMLButtonElement>(null);
    const input = useRef<HTMLTextAreaElement>(null);
    const log = useRef<HTMLDivElement>(null);
    const returnFocus = useRef(false);

    useEffect(() => {
        saved = { open, messages };
    }, [open, messages]);

    useEffect(() => {
        if (open) {
            input.current?.focus();
        } else if (returnFocus.current) {
            // After render, so the launcher is visible again on narrow screens.
            returnFocus.current = false;
            launcher.current?.focus();
        }
    }, [open]);

    useEffect(() => {
        log.current?.scrollTo({ top: log.current.scrollHeight });
    }, [messages, sending, open]);

    const close = () => {
        returnFocus.current = true;
        setOpen(false);
    };

    const send = async (event?: FormEvent) => {
        event?.preventDefault();
        const question = draft.trim();
        if (question === '' || sending) {
            return;
        }
        setDraft('');
        setMessages((list) => [...list, { role: 'user', text: question }]);
        setSending(true);
        try {
            const response = await post('/api/chat', { message: question });
            const data = (await response.json().catch(() => ({}))) as { answer?: string; sources?: Source[] };
            if (response.ok && typeof data.answer === 'string') {
                setMessages((list) => [...list, { role: 'assistant', text: data.answer as string, sources: data.sources ?? [] }]);
            } else {
                const key = response.status === 429 ? 'chat.too_many' : response.status === 422 ? 'chat.invalid' : 'chat.unavailable';
                setMessages((list) => [...list, { role: 'assistant', text: t(key), error: true }]);
            }
        } catch {
            setMessages((list) => [...list, { role: 'assistant', text: t('chat.unavailable'), error: true }]);
        } finally {
            setSending(false);
            input.current?.focus();
        }
    };

    const reset = () => {
        setMessages([]);
        void post('/api/chat/reset').catch(() => undefined);
        input.current?.focus();
    };

    return (
        <div className={`v3 v3-chat${open ? ' v3-chat--open' : ''}`}>
            {open && (
                <section
                    id={panelId}
                    className="v3-chat__panel"
                    role="dialog"
                    aria-modal="false"
                    aria-labelledby={titleId}
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                            event.stopPropagation();
                            close();
                        }
                    }}
                >
                    <header className="v3-chat__head">
                        <h2 id={titleId}>{t('chat.title')}</h2>
                        <div className="v3-chat__tools">
                            {messages.length > 0 && (
                                <button type="button" className="v3-chat__text-btn" onClick={reset} disabled={sending}>
                                    {t('chat.reset')}
                                </button>
                            )}
                            <button type="button" className="icon-btn" aria-label={t('chat.close')} title={t('chat.close')} onClick={close}>
                                <Icon name="close" />
                            </button>
                        </div>
                    </header>
                    <div ref={log} className="v3-chat__log" role="log" aria-live="polite" aria-busy={sending}>
                        <p className="v3-chat__msg v3-chat__msg--bot">{t('chat.greeting')}</p>
                        {messages.map((message, index) => (
                            <div
                                key={index}
                                className={`v3-chat__msg v3-chat__msg--${message.role === 'user' ? 'user' : 'bot'}${message.error ? ' v3-chat__msg--error' : ''}`}
                            >
                                <p>{message.text}</p>
                                {message.sources && message.sources.length > 0 && (
                                    <ul className="v3-chat__sources" aria-label={t('chat.sources')}>
                                        {message.sources.map((source) => (
                                            <li key={source.url}>
                                                <Link href={source.url}>{source.title}</Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        ))}
                        {sending && <p className="v3-chat__msg v3-chat__msg--bot v3-chat__typing">{t('chat.thinking')}</p>}
                    </div>
                    <form className="v3-chat__form" onSubmit={send}>
                        <label htmlFor={`${panelId}-input`} className="sr-only">
                            {t('chat.label')}
                        </label>
                        <textarea
                            id={`${panelId}-input`}
                            ref={input}
                            className="v3-chat__input"
                            rows={1}
                            maxLength={MAX_QUESTION}
                            enterKeyHint="send"
                            placeholder={t('chat.placeholder')}
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                                    void send(event);
                                }
                            }}
                        />
                        <button type="submit" className="v3-chat__send" aria-label={t('chat.send')} title={t('chat.send')} disabled={sending || draft.trim() === ''}>
                            <Icon name="send" />
                        </button>
                    </form>
                </section>
            )}
            <button
                ref={launcher}
                type="button"
                className="v3-chat__launcher"
                aria-expanded={open}
                aria-controls={open ? panelId : undefined}
                aria-label={open ? t('chat.close') : t('chat.open')}
                title={open ? t('chat.close') : t('chat.open')}
                onClick={() => (open ? close() : setOpen(true))}
            >
                <Icon name={open ? 'close' : 'chat'} />
            </button>
        </div>
    );
}
