import type { OpportunityType } from '../../types';
import type { IconName } from './Icon';

/** Each opportunity type's icon, shared by the card and the create form. */
export const OPPORTUNITY_TYPE_ICONS: Readonly<Record<OpportunityType, IconName>> = {
  gig: 'mic',
  collaboration: 'collaborate',
  jam: 'music',
  replacement: 'swap',
  event: 'ticket',
};
