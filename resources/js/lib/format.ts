/** ₱ amount from centavos: whole pesos without decimals, otherwise two decimals (₱1,650 · ₱99.50). */
export function money(centavos: number): string {
    const whole = centavos % 100 === 0;
    return (
        '₱' +
        (centavos / 100).toLocaleString('en-US', {
            minimumFractionDigits: whole ? 0 : 2,
            maximumFractionDigits: whole ? 0 : 2,
        })
    );
}

/** Splits stored plain text into paragraphs at blank lines. */
export function paragraphs(text: string | null | undefined): string[] {
    return (text ?? '')
        .replace(/\r\n?/g, '\n')
        .split('\n\n')
        .map((block) => block.trim())
        .filter((block) => block !== '');
}

/** "buri, pandan" → "Buri, Pandan". */
export function fiberList(fibers: string): string {
    return fibers
        .split(',')
        .map((f) => f.trim())
        .filter((f) => f !== '')
        .map((f) => f.charAt(0).toUpperCase() + f.slice(1).toLowerCase())
        .join(', ');
}
