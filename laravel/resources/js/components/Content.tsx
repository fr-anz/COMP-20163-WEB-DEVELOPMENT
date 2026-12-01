import { paragraphs } from '@/lib/format';

/** Plain-text paragraphs, always escaped (stored HTML shows as text). */
export function Paragraphs({ text, className }: { text: string | null | undefined; className?: string }) {
    return (
        <>
            {paragraphs(text).map((block, index) => (
                <p key={index} className={className}>
                    {block}
                </p>
            ))}
        </>
    );
}

/**
 * One source per line ("Author. Title. Publisher, Year. URL"); a final
 * http(s) token becomes a link. Renders nothing without sources.
 */
export function Sources({ text, className }: { text: string | null | undefined; className?: string }) {
    const lines = (text ?? '')
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '');
    if (lines.length === 0) {
        return null;
    }
    return (
        <ol className={className}>
            {lines.map((line, index) => {
                const last = line.split(' ').pop() ?? '';
                if (last.startsWith('https://') || last.startsWith('http://')) {
                    const label = line.slice(0, line.length - last.length).trim();
                    return (
                        <li key={index}>
                            {label !== '' && `${label} `}
                            <a className="link" href={last} rel="noopener">
                                {last}
                            </a>
                        </li>
                    );
                }
                return <li key={index}>{line}</li>;
            })}
        </ol>
    );
}
