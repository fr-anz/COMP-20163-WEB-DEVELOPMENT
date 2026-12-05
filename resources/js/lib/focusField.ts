import type { MouseEvent } from 'react';

/**
 * Error-summary links (#field-id): put the cursor in the field, not just scroll to it,
 * and centre it so the sticky header never covers the field or its message.
 */
export function focusField(event: MouseEvent<HTMLAnchorElement>, id: string): void {
    const field = document.getElementById(id);
    if (!field) {
        return;
    }
    event.preventDefault();
    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: 'center' });
}
