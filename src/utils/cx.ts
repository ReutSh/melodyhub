/** Joins class names, skipping empty values: cx(styles.a, isOn && styles.on). */
export function cx(...classNames: (string | false | null | undefined)[]): string {
  return classNames.filter(Boolean).join(' ');
}
