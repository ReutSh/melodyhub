import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Architecture rules from CLAUDE.md §3, enforced as lint errors.
const MOCKS_IMPORT = {
  group: ['**/mocks', '**/mocks/**'],
  message: 'Only src/services/ may import mock data. Get data through a service function instead.',
};
const SERVICES_IMPORT = {
  group: ['**/services', '**/services/**'],
  message: 'Components receive data through props. Call services from a route screen (src/routes/) and pass the data down.',
};

export default defineConfig([
  globalIgnores(['dist', 'node_modules', 'eslint.config.js']),

  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      reactHooks.configs.flat['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-console': 'error',
      'no-debugger': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      'no-restricted-imports': ['error', { patterns: [MOCKS_IMPORT] }],
    },
  },

  // Services are the only layer allowed to read mocks.
  {
    files: ['src/services/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },

  // Components are props-only: no mocks and no services.
  {
    files: ['src/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [MOCKS_IMPORT, SERVICES_IMPORT] }],
    },
  },

  // Tests may use mock data and services directly, as fixtures.
  {
    files: ['src/**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },

  // Node-side files: config and browser tests.
  {
    files: ['vite.config.ts', 'playwright.config.ts', 'e2e/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
]);
