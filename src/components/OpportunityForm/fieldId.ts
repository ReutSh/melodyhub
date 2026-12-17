import type { OpportunityField } from '../../utils/opportunityValidation';

/** Each field's id is `opportunity-{field}` (a radio group's first option has it), so error links can reach it. */
export const fieldId = (field: OpportunityField): string => `opportunity-${field}`;
