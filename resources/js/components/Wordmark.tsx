/** The "habı" wordmark with its woven tittle, as in the reference header and footer. */
export default function Wordmark({ size, inverse = false, label }: { size: number; inverse?: boolean; label: string }) {
    return (
        <span
            className="relative inline-flex items-baseline font-display font-bold leading-none"
            role="img"
            aria-label={label}
            style={{
                fontSize: `${size}px`,
                color: inverse ? 'var(--color-text-inverse)' : 'var(--color-text-primary)',
                letterSpacing: '-0.035em',
                fontVariationSettings: "'opsz' 96",
            }}
        >
            <span aria-hidden="true">hab</span>
            <span aria-hidden="true" className="relative">
                ı
                <img
                    src="/assets/img/reference/wordmark-tittle.svg"
                    alt=""
                    className="absolute left-1/2 -translate-x-1/2 max-w-none"
                    style={{ width: '.2em', height: '.2em', top: '-.02em' }}
                />
            </span>
        </span>
    );
}
