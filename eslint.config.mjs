// @ts-check
import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import importPlugin from 'eslint-plugin-import';

/** @type {import('eslint').Linter.Config[]} */
export default [
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: './tsconfig.json',
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      import: importPlugin,
    },
    rules: {
      // ── Layer boundary enforcement ────────────────────────────────────────
      // Core must stay pure: no imports from ui/ or platform/.
      // Platform adapters must not import from ui/.
      // This is the most important architectural rule in this codebase.
      'no-restricted-imports': ['error', {
        patterns: [
          {
            // core/* must never import from ui/ or platform/
            group: ['**/ui/**', '**/platform/**'],
            message: 'Core layer must not import from ui/ or platform/. Add a port in src/core/ports/ instead.',
          },
        ],
      }],
    },
  },
  // Stricter zone: core files get the full restriction
  {
    files: ['src/core/**/*.ts'],
    languageOptions: {
      parser: tsParser,
    },
    plugins: {
      import: importPlugin,
    },
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          {
            group: ['**/ui/**'],
            message: 'core/ must not import from ui/. Depend on ports instead.',
          },
          {
            group: ['**/platform/**'],
            message: 'core/ must not import from platform/. Depend on ports instead.',
          },
        ],
      }],
    },
  },
  // platform/adapters must not import from ui/
  {
    files: ['src/platform/**/*.ts'],
    languageOptions: {
      parser: tsParser,
    },
    plugins: {
      import: importPlugin,
    },
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          {
            group: ['**/ui/**'],
            message: 'platform/ must not import from ui/. Only sidePanelHost.ts (composition root) may wire both layers.',
          },
        ],
      }],
    },
  },
  // Exclude composition root from platform restriction — it is the one file
  // explicitly allowed to import from both platform/ and ui/.
  {
    files: ['src/platform/sidePanelHost.ts'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  {
    ignores: ['dist/**', 'node_modules/**', '*.mjs'],
  },
];
