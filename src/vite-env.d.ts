/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 0–1: the share of simulated writes that fail, for trying rollback by hand (default 0). */
  readonly VITE_SIMULATE_FAILURE_RATE?: string;
  /** 'true' adds the demo tools to a production build (they're always on in development). */
  readonly VITE_DEMO_TOOLS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
