import js from '@eslint/js'
import globals from 'globals'
import hooks from 'eslint-plugin-react-hooks'
import ts from 'typescript-eslint'

export default ts.config(
  { ignores: ['ai-intelligence-center', 'dist', 'dist-*', 'node_modules', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ['**/*.{ts,tsx}'], plugins: { 'react-hooks': hooks }, rules: { ...hooks.configs.recommended.rules, '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }] }, languageOptions: { globals: globals.browser } },
  { files: ['scripts/**/*.mjs', 'tools/**/*.mjs'], languageOptions: { globals: globals.node } },
  {
    files: ['src/screens/**', 'src/ui/**', 'src/engine/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['dexie', '**/data/db', '**/data/db.ts'], message: 'Opslag loopt via de repository-laag.' }] }] },
  },
)
