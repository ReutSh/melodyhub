import { useLocation } from 'react-router';

/** Shows the current pathname, so tests can check where a link went. */
export function CurrentPath() {
  return <output data-testid="path">{useLocation().pathname}</output>;
}
