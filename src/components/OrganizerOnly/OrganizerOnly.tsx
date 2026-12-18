import { Link } from 'react-router';
import { Icon } from '../Icon';
import styles from './OrganizerOnly.module.css';

export interface OrganizerOnlyProps {
  opportunityId: string;
  /** The heading; defaults to the access rule (specs/stage-1.md §14.3). */
  title?: string;
}

/** Shown when someone other than the organizer opens Edit or Manage (or a cancelled one's Edit). */
export function OrganizerOnly({ opportunityId, title = 'Only the organizer can manage this opportunity' }: OrganizerOnlyProps) {
  return (
    <section className={styles.notice} aria-labelledby="organizer-only-title">
      <Icon name="lock" className={styles.icon} />
      <h1 id="organizer-only-title" className={styles.title}>
        {title}
      </h1>
      <Link to={`/opportunities/${opportunityId}`} className={styles.link}>
        Go to the opportunity
      </Link>
    </section>
  );
}
