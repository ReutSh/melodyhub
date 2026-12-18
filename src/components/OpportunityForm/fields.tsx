import { memo } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import type { OpportunityField } from '../../utils/opportunityValidation';
import { Icon } from '../Icon';
import { fieldId } from './fieldId';
import styles from './OpportunityForm.module.css';

const describedBy = (...ids: (string | false | undefined)[]): string | undefined => ids.filter(Boolean).join(' ') || undefined;

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} className={styles.error}>
      <Icon name="alert" className={styles.errorIcon} />
      {message}
    </p>
  );
}

interface CommonProps {
  field: OpportunityField;
  label: string;
  value: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  /** Extra ids for aria-describedby, e.g. a note that applies to several fields. */
  extraDescription?: string;
  onChange: (field: OpportunityField, value: string) => void;
  onBlur: (field: OpportunityField) => void;
}

function Label({ id, label, optional }: { id: string; label: string; optional?: boolean }) {
  return (
    <label htmlFor={id} className={styles.label}>
      {label}
      {optional && <span className={styles.optional}> (optional)</span>}
    </label>
  );
}

export interface TextFieldProps extends CommonProps {
  type?: 'text' | 'date' | 'time' | 'email' | 'tel';
  multiline?: boolean;
  rows?: number;
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
  min?: string;
  /** Shown under the input, e.g. a preview of parsed tags. */
  children?: ReactNode;
}

export function TextField(props: TextFieldProps) {
  const { field, label, value, error, hint, optional, extraDescription, onChange, onBlur, type = 'text', multiline, rows = 4 } = props;
  const id = fieldId(field);
  const shared = {
    id,
    name: field,
    value,
    className: styles.input,
    'aria-invalid': error ? true : undefined,
    'aria-required': optional ? undefined : true,
    'aria-describedby': describedBy(hint && `${id}-hint`, error && `${id}-error`, extraDescription),
    onBlur: () => {
      onBlur(field);
    },
  };
  return (
    <div className={styles.field}>
      <Label id={id} label={label} optional={optional} />
      {hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      {multiline ? (
        <textarea
          {...shared}
          rows={rows}
          onChange={(event) => {
            onChange(field, event.target.value);
          }}
        />
      ) : (
        <input
          {...shared}
          type={type}
          inputMode={props.inputMode}
          autoComplete={props.autoComplete ?? 'off'}
          min={props.min}
          onChange={(event) => {
            onChange(field, event.target.value);
          }}
        />
      )}
      {props.children}
      {error && <FieldError id={`${id}-error`} message={error} />}
    </div>
  );
}

interface SelectOption {
  value: string;
  label: string;
}

type OptionGroupList = readonly { label: string; options: readonly SelectOption[] }[];
const NO_GROUPS: OptionGroupList = [];

/**
 * Long option lists (every time zone: about 400) render once, not on every keystroke elsewhere in
 * the form: memo skips them while the `groups` array is the same, so pass a memoized one.
 */
const OptionGroups = memo(function OptionGroups({ groups }: { groups: OptionGroupList }) {
  return groups.map((group) => (
    <optgroup key={group.label} label={group.label}>
      {group.options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </optgroup>
  ));
});

export interface SelectFieldProps extends CommonProps {
  options: readonly SelectOption[];
  /** Options shown in labelled groups after `options`. Keep the array stable (useMemo): see OptionGroups. */
  groups?: OptionGroupList;
}

export function SelectField({ field, label, value, error, hint, optional, extraDescription, onChange, onBlur, options, groups = NO_GROUPS }: SelectFieldProps) {
  const id = fieldId(field);
  return (
    <div className={styles.field}>
      <Label id={id} label={label} optional={optional} />
      {hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      <select
        id={id}
        name={field}
        value={value}
        className={styles.input}
        aria-invalid={error ? true : undefined}
        aria-required={optional ? undefined : true}
        aria-describedby={describedBy(hint && `${id}-hint`, error && `${id}-error`, extraDescription)}
        onChange={(event) => {
          onChange(field, event.target.value);
        }}
        onBlur={() => {
          onBlur(field);
        }}
      >
        <option value="">Choose…</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        <OptionGroups groups={groups} />
      </select>
      {error && <FieldError id={`${id}-error`} message={error} />}
    </div>
  );
}

export interface ChoiceGroupProps {
  field: OpportunityField;
  legend: string;
  value: string;
  options: readonly { value: string; label: string }[];
  error?: string;
  onChange: (field: OpportunityField, value: string) => void;
  onBlur: (field: OpportunityField) => void;
}

/** Radio buttons in a fieldset. The first option carries the field's id, for error links. */
export function ChoiceGroup({ field, legend, value, options, error, onChange, onBlur }: ChoiceGroupProps) {
  const id = fieldId(field);
  return (
    <fieldset className={styles.choiceGroup}>
      <legend className={styles.label}>{legend}</legend>
      <div className={styles.choices}>
        {options.map((option, index) => {
          const optionId = index === 0 ? id : `${id}-${option.value}`;
          return (
            <label key={option.value} htmlFor={optionId} className={styles.choice}>
              <input
                id={optionId}
                type="radio"
                name={field}
                value={option.value}
                checked={value === option.value}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                onChange={() => {
                  onChange(field, option.value);
                }}
                onBlur={() => {
                  onBlur(field);
                }}
              />
              {option.label}
            </label>
          );
        })}
      </div>
      {error && <FieldError id={`${id}-error`} message={error} />}
    </fieldset>
  );
}
