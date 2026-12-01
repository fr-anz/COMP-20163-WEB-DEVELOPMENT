import { useState } from 'react';
import Icon from '@/components/Icon';
import { FieldError } from '@/components/admin/ui';

type Props = {
    name?: string;
    current: string | null;
    currentAlt?: string;
    /** Thumbnail box size classes (4:5 by default; 16:9 for journal covers). */
    thumbClass?: string;
    showEmptyThumb?: boolean;
    label?: string;
    hint?: string;
    error?: string;
};

/**
 * Current image thumbnail and an upload control. Names the chosen file and
 * warns before sending when it is over the 2 MB limit (as admin.js did).
 */
export default function ImagePicker({
    name = 'image',
    current,
    currentAlt = 'Current main image',
    thumbClass = 'h-16 w-[52px]',
    showEmptyThumb = true,
    label = 'Upload image',
    hint = 'JPG, PNG or WebP · up to 2 MB · 4:5, neutral background',
    error,
}: Props) {
    const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
    const id = `f-${name}`;
    return (
        <>
            <div className="flex flex-wrap items-center gap-3 rounded-control border-[1.5px] border-dashed border-line-strong bg-page p-3">
                {(current || showEmptyThumb) && (
                    <div className={`${thumbClass} flex-none overflow-hidden rounded-sm border border-line bg-[#F3EEE4]`}>
                        {current && <img src={current} alt={currentAlt} className="block h-full w-full object-contain" />}
                    </div>
                )}
                <label className="btn btn--secondary btn--sm">
                    <Icon name="upload" size={18} />
                    <span>{label}</span>
                    <input
                        type="file"
                        name={name}
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        aria-describedby={`${id}-hint${error ? ` ${id}-err` : ''}`}
                        aria-invalid={error ? true : undefined}
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            setNote(
                                !file
                                    ? null
                                    : file.size > 2 * 1024 * 1024
                                      ? { text: `${file.name} is larger than 2 MB — choose a smaller image.`, error: true }
                                      : { text: `Selected: ${file.name}`, error: false },
                            );
                        }}
                    />
                </label>
                <span id={`${id}-hint`} className={`text-caption ${note?.error ? 'text-error' : 'text-ink-2'}`}>
                    {note ? note.text : hint}
                </span>
            </div>
            <FieldError id={id} message={error} />
        </>
    );
}
