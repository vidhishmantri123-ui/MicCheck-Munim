import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';

/**
 * Flat ESLint config.
 * The react/jsx-no-literals rule flags hard-coded JSX text so copy must live in
 * i18n. A small allowlist covers pure symbols (₹, •, ×, separators) and the
 * language codes. Set to "warn" so the rule surfaces violations without
 * breaking the build; flip to "error" once the backlog is cleared.
 */
export default [
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
      globals: { ...globals.browser, ...globals.es2021 },
    },
    plugins: { react, 'react-hooks': reactHooks, '@typescript-eslint': tseslint },
    settings: { react: { version: 'detect' } },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react/jsx-no-literals': [
        'warn',
        {
          noStrings: true,
          allowedStrings: ['₹', '•', '/', '×', '·', '−', '+', 'EN', 'HI', 'MR'],
        },
      ],
      'react/jsx-uses-vars': 'warn',
      'react/react-in-jsx-scope': 'off',
      'react/jsx-uses-react': 'off',
      'react/prop-types': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
];