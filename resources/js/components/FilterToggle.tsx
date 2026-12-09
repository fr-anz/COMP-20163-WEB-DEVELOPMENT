import Icon from '@/components/Icon';

type Props = {
    /** id of the .v3-filters panel it opens. */
    controls: string;
    open: boolean;
    onToggle: () => void;
    /** Filters currently applied, shown as a count on the button. */
    active: number;
    label?: string;
    activeLabel?: string;
};

/** The "Filters" button that opens a .v3-filters panel on small screens; habi-v3.css hides it where the panel is always shown. */
export default function FilterToggle({ controls, open, onToggle, active, label = 'Filters', activeLabel = 'active' }: Props) {
    return (
        <button type="button" className="btn btn--secondary v3-filter-toggle inline-flex" aria-expanded={open} aria-controls={controls} onClick={onToggle}>
            <Icon name="filter" size={18} />
            {label}
            {active > 0 && (
                <span className="v3-filter-count">
                    {active}
                    <span className="sr-only"> {activeLabel}</span>
                </span>
            )}
        </button>
    );
}
