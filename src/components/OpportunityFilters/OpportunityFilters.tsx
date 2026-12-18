import { useId, useState } from 'react';
import type { OpportunityQuery, TypeFilter } from '../../types';
import { cx } from '../../utils/cx';
import { TYPE_FILTER_LABELS, TYPE_FILTERS } from '../../utils/opportunity';
import styles from './OpportunityFilters.module.css';

export interface OpportunityFiltersProps {
  query: OpportunityQuery;
  /** Every genre in use, for the genre select. */
  genres: readonly string[];
  /** A new query, applied at once (the hub puts it in the URL). */
  onChange: (query: OpportunityQuery) => void;
  /** Leaves out "Show past" (the calendar moves back through dates instead). */
  hidePast?: boolean;
}

const FORMATS = [
  { value: '', label: 'Any' },
  { value: 'online', label: 'Online' },
  { value: 'in_person', label: 'In person' },
] as const;

const EVENT_KIND_FILTERS: readonly TypeFilter[] = ['show', 'workshop', 'open_mic'];

/**
 * The hub's filters (product §13.4): type (with event kinds), genre, location, online or in person,
 * a date range and "show past". Every change applies at once. Ids are unique per instance, since the
 * hub renders it inline from 768px and in a dialog on phones.
 */
export function OpportunityFilters({ query, genres, onChange, hidePast = false }: OpportunityFiltersProps) {
  const id = useId();
  const [location, setLocation] = useState(query.location ?? '');
  // Follow the URL (Back, a removed chip) while the field isn't being edited.
  const [syncedLocation, setSyncedLocation] = useState(query.location);
  if (syncedLocation !== query.location) {
    setSyncedLocation(query.location);
    setLocation(query.location ?? '');
  }
  const types = query.types ?? [];
  const toggleType = (type: TypeFilter, on: boolean) => {
    const next = on ? [...types, type] : types.filter((t) => t !== type);
    onChange({ ...query, types: next.length ? TYPE_FILTERS.filter((t) => next.includes(t)) : undefined });
  };
  const commitLocation = () => {
    const value = location.trim() || undefined;
    if (value !== query.location) onChange({ ...query, location: value });
  };

  const typeBox = (type: TypeFilter, nested = false) => (
    <label key={type} className={cx(styles.check, nested && styles.nested)}>
      <input
        type="checkbox"
        checked={types.includes(type)}
        onChange={(event) => {
          toggleType(type, event.target.checked);
        }}
      />
      {TYPE_FILTER_LABELS[type]}
    </label>
  );

  return (
    <div className={styles.wrap}>
    <div className={styles.filters}>
      <fieldset className={cx(styles.group, styles.typeGroup)}>
        <legend className={styles.legend}>Type</legend>
        <div className={styles.types}>
          {TYPE_FILTERS.filter((type) => !EVENT_KIND_FILTERS.includes(type)).map((type) => typeBox(type))}
          {EVENT_KIND_FILTERS.map((type) => typeBox(type, true))}
        </div>
      </fieldset>

      <div className={styles.group}>
        <label className={styles.legend} htmlFor={`${id}-genre`}>
          Genre
        </label>
        <select
          id={`${id}-genre`}
          className={styles.input}
          value={query.genre ?? ''}
          onChange={(event) => {
            onChange({ ...query, genre: event.target.value || undefined });
          }}
        >
          <option value="">Any genre</option>
          {/* Keeps a genre from a shared link selectable before the list loads. */}
          {query.genre && !genres.some((g) => g.toLowerCase() === query.genre?.toLowerCase()) && <option value={query.genre}>{query.genre}</option>}
          {genres.map((genre) => (
            <option key={genre} value={genre}>
              {genre}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.group}>
        <label className={styles.legend} htmlFor={`${id}-location`}>
          Location
        </label>
        <input
          id={`${id}-location`}
          className={styles.input}
          type="text"
          placeholder="City or venue"
          value={location}
          aria-describedby={`${id}-location-hint`}
          onChange={(event) => {
            setLocation(event.target.value);
          }}
          onBlur={commitLocation}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commitLocation();
            }
          }}
        />
        <p id={`${id}-location-hint`} className={styles.hint}>
          Applies when you press Enter or leave the field
        </p>
      </div>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>Online or in person</legend>
        <div className={styles.formats}>
        {FORMATS.map((format) => (
          <label key={format.value} className={styles.check}>
            <input
              type="radio"
              name={`${id}-format`}
              checked={(query.format ?? '') === format.value}
              onChange={() => {
                onChange({ ...query, format: format.value || undefined });
              }}
            />
            {format.label}
          </label>
        ))}
        </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>Dates</legend>
        <div className={styles.dates}>
          <label className={styles.dateLabel}>
            From
            <DateField
              value={query.from}
              max={query.to}
              onApply={(from) => {
                onChange({ ...query, from });
              }}
            />
          </label>
          <label className={styles.dateLabel}>
            To
            <DateField
              value={query.to}
              min={query.from}
              onApply={(to) => {
                onChange({ ...query, to });
              }}
            />
          </label>
        </div>
        {!hidePast && (
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={query.past ?? false}
              onChange={(event) => {
                onChange({ ...query, past: event.target.checked || undefined });
              }}
            />
            Show past
          </label>
        )}
      </fieldset>
    </div>
    </div>
  );
}

interface DateFieldProps {
  value: string | undefined;
  min?: string;
  max?: string;
  onApply: (value: string | undefined) => void;
}

/**
 * A date that applies on leaving the field or Enter, as Location does: typing a year digit by digit
 * would otherwise add a history entry for each one.
 */
function DateField({ value, min, max, onApply }: DateFieldProps) {
  const [text, setText] = useState(value ?? '');
  // Follows the query when it changes from outside (Back, a removed chip).
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    setSynced(value);
    setText(value ?? '');
  }
  const apply = () => {
    if ((text || undefined) !== value) onApply(text || undefined);
  };
  return (
    <input
      type="date"
      className={styles.input}
      value={text}
      min={min}
      max={max}
      onChange={(event) => {
        setText(event.target.value);
      }}
      onBlur={apply}
      onKeyDown={(event) => {
        if (event.key === 'Enter') apply();
      }}
    />
  );
}
