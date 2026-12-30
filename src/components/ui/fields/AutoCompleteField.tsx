import { useState, useRef, useEffect, useMemo, useId } from 'react';
import type { ReactNode, KeyboardEvent } from 'react';
import { fuzzySearch } from '../../../lib/fuzzyMatch';
import Button from '../buttons/Button';
import { useTranslation } from '../../../i18n/i18n';

interface AutoCompleteFieldProps<T> {
  items: T[];
  getLabel: (item: T) => string;
  getKey?: (item: T) => string;
  getDescription?: (item: T) => string;
  placeholder?: string;
  onSelect: (item: T) => void;
  /** Close the suggestion list after a selection. Default true (single-select picker). */
  closeOnSelect?: boolean;
  /** What happens to the typed query after a selection. Default 'label'. */
  selectQueryBehavior?: 'label' | 'clear' | 'keep';
  /** Render an explicit action control (e.g. "+") on each suggestion row. */
  actionIcon?: ReactNode;
  actionLabel?: string;
  maxResults?: number;
  emptyMessage?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}

// Builds contiguous matched/unmatched runs so highlighting only wraps the
// characters that actually matched, instead of one <span> per character.
function renderHighlighted(label: string, indices: number[]): ReactNode {
  if (indices.length === 0) return label;
  const matchedAt = new Set(indices);
  const segments: { text: string; matched: boolean }[] = [];

  let current = '';
  let currentMatched = false;
  for (let i = 0; i < label.length; i++) {
    const matched = matchedAt.has(i);
    if (current.length === 0) {
      current = label[i];
      currentMatched = matched;
    } else if (matched === currentMatched) {
      current += label[i];
    } else {
      segments.push({ text: current, matched: currentMatched });
      current = label[i];
      currentMatched = matched;
    }
  }
  if (current.length > 0) segments.push({ text: current, matched: currentMatched });

  return segments.map((seg, i) =>
    seg.matched ? (
      <mark key={i} className="bg-warning-subtle px-0 rounded-1">
        {seg.text}
      </mark>
    ) : (
      <span key={i}>{seg.text}</span>
    ),
  );
}

function AutoCompleteField<T>({
  items,
  getLabel,
  getKey,
  getDescription,
  placeholder,
  onSelect,
  closeOnSelect = true,
  selectQueryBehavior = 'label',
  actionIcon,
  actionLabel,
  maxResults = 8,
  emptyMessage,
  disabled = false,
  autoFocus = false,
}: AutoCompleteFieldProps<T>) {
  const { t } = useTranslation();
  // Callers usually pass their own translated copy for these; fall back to
  // this component's own (translated) defaults when they don't.
  const resolvedPlaceholder = placeholder ?? t('autocomplete.searchDefault');
  const resolvedActionLabel = actionLabel ?? t('autocomplete.addDefault');
  const resolvedEmptyMessage = emptyMessage ?? t('autocomplete.noMatchesDefault');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();
  const keyOf = getKey ?? getLabel;

  const results = useMemo(
    () => fuzzySearch(query, items, getLabel, maxResults),
    [query, items, getLabel, maxResults],
  );

  // Derive the displayed highlight index from state + the current result
  // set instead of syncing it back via an effect, which would otherwise
  // trigger an extra render pass on every keystroke.
  const activeOptionIndex =
    results.length === 0 ? -1 : Math.min(Math.max(activeIndex, 0), results.length - 1);

  // Close the dropdown when clicking outside this widget. Scoped to this
  // instance's own container, so multiple AutoCompleteFields on the same
  // page (e.g. one per semester) never interfere with one another.
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (item: T) => {
    onSelect(item);
    if (closeOnSelect) setOpen(false);
    if (selectQueryBehavior === 'label') setQuery(getLabel(item));
    else if (selectQueryBehavior === 'clear') setQuery('');
    inputRef.current?.focus();
  };

  const clearQuery = () => {
    setQuery('');
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  // All keyboard handling lives on the input itself (not a global document
  // listener), so each instance only reacts to keys typed into its own
  // field. ArrowUp/ArrowDown move a numeric activeIndex rather than trying
  // to match the current text against a suggestion, which stays correct
  // even with duplicate labels or rapid typing.
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (results.length > 0) setActiveIndex((activeOptionIndex + 1) % results.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (results.length > 0)
          setActiveIndex((activeOptionIndex - 1 + results.length) % results.length);
        break;
      case 'Enter':
        e.preventDefault();
        if (activeOptionIndex >= 0 && activeOptionIndex < results.length) {
          handleSelect(results[activeOptionIndex].item);
        }
        break;
      case 'Escape':
        e.preventDefault();
        if (query.length > 0) clearQuery();
        else setOpen(false);
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        break;
    }
  };

  return (
    <div className="position-relative" ref={containerRef}>
      <div className="input-group">
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && activeOptionIndex >= 0 ? `${listboxId}-opt-${activeOptionIndex}` : undefined
          }
          className="form-control"
          value={query}
          placeholder={resolvedPlaceholder}
          disabled={disabled}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
        />
        {query.length > 0 && (
          <Button
            variant="outline-secondary"
            ariaLabel={t('autocomplete.clearSearch')}
            onClick={clearQuery}
          >
            &times;
          </Button>
        )}
      </div>
      {open && !disabled && (
        <ul
          id={listboxId}
          role="listbox"
          className="list-group position-absolute w-100 shadow-sm"
          style={{ zIndex: 1050, maxHeight: '280px', overflowY: 'auto' }}
        >
          {results.length === 0 ? (
            <li className="list-group-item text-muted small">{resolvedEmptyMessage}</li>
          ) : (
            results.map((result, i) => (
              <li
                id={`${listboxId}-opt-${i}`}
                role="option"
                aria-selected={i === activeOptionIndex}
                key={keyOf(result.item)}
                className={`list-group-item d-flex justify-content-between align-items-center ${
                  i === activeOptionIndex ? 'active' : ''
                }`}
                onMouseEnter={() => setActiveIndex(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSelect(result.item)}
                style={{ cursor: 'pointer' }}
              >
                <span>
                  {renderHighlighted(getLabel(result.item), result.indices)}
                  {getDescription && (
                    <span className={`ms-2 small ${i === activeOptionIndex ? '' : 'text-muted'}`}>
                      {getDescription(result.item)}
                    </span>
                  )}
                </span>
                {actionIcon && (
                  <Button
                    variant="outline-primary"
                    size="sm"
                    className="ms-2"
                    ariaLabel={resolvedActionLabel}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelect(result.item);
                    }}
                  >
                    {actionIcon}
                  </Button>
                )}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

export default AutoCompleteField;
