/** Where a page was opened from, carried in router state (specs/stage-1-improvements.md §5). */
export interface FromLocation {
  pathname: string;
  search: string;
  /** Completes "Back to …", e.g. "the feed" or "Lena Park’s profile". */
  label: string;
}

export interface FromState {
  from: FromLocation;
}
