import { fixupConfigRules } from '@eslint/compat';
import { FlatCompat } from '@eslint/eslintrc';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import js from '@eslint/js';
import pluginOxlint from 'eslint-plugin-oxlint';
import skipFormatting from 'eslint-config-prettier/flat';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const compat = new FlatCompat({
  baseDirectory: dirname(fileURLToPath(import.meta.url)),
});

export default defineConfig([
  globalIgnores(['dist/**', 'dist-ssr/**', 'coverage/**']),
  js.configs.recommended,
  ...fixupConfigRules(compat.extends('airbnb-base')).map((config) => ({
    ...config,
    files: ['src/**/*.js', 'scripts/**/*.js', 'tests/**/*.js'],
  })),
  {
    languageOptions: { ecmaVersion: 'latest', globals: globals.node },
  },
  {
    files: ['src/**/*.js', 'scripts/**/*.js', 'tests/**/*.js'],
    rules: {
      'import/no-extraneous-dependencies': ['error', { devDependencies: true }],
      'import/extensions': ['error', 'ignorePackages', { js: 'always' }],
      'import/prefer-default-export': 'off',
      'no-console': ['error', { allow: ['error'] }],
    },
  },
  {
    files: ['src/playback.js'],
    languageOptions: { globals: globals.browser },
    rules: {
      'no-param-reassign': ['error', { props: false }],
    },
  },
  ...pluginOxlint.buildFromOxlintConfigFile('.oxlintrc.json'),
  skipFormatting,
  {
    rules: {
      semi: ['error', 'always'],
      'comma-dangle': ['error', 'always-multiline'],
    },
  },
]);
