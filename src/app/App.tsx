import styles from './App.module.css';

/**
 * Placeholder shell for feature/scaffold.
 * Replaced by the router and AppLayout in feature/layout-and-nav (specs/stage-1.md §12.4).
 */
export function App() {
  return (
    <main className={styles.placeholder}>
      <h1 className={styles.title}>MelodyHub</h1>
      <p className={styles.tagline}>A social network for musicians.</p>
    </main>
  );
}
