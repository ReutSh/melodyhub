/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 0–1: the share of simulated writes that fail, for trying rollback by hand (default 0). */
  readonly VITE_SIMULATE_FAILURE_RATE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
