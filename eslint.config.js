// Lint rules of the extension (S29, S30). The extension's modules run in GJS inside GNOME Shell and its preferences
// process; the tests and scripts run in Node. Formatting is Prettier's job, so no rule here is about layout.
import js from '@eslint/js';
import sonarjs from 'eslint-plugin-sonarjs';

// What GJS and GNOME Shell put into the global scope of an extension (gjs.guide, "Extension anatomy"). Everything else
// arrives through an import.
const gjsGlobals = {
  console: 'readonly',
  global: 'readonly',
  log: 'readonly',
  logError: 'readonly',
  print: 'readonly',
  printerr: 'readonly',
  TextDecoder: 'readonly',
  TextEncoder: 'readonly',
};

// Properties whose value people read on screen.
const UI_TEXT = '/^(title|subtitle|description|label|text|tooltip_text|disabled_text|placeholder_text)$/';

const nodeGlobals = {
  Buffer: 'readonly',
  console: 'readonly',
  process: 'readonly',
  URL: 'readonly',
};

export default [
  { ignores: ['dist/', 'node_modules/', 'icons/'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: gjsGlobals },
    rules: {
      eqeqeq: 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  // S29: 400 lines of code per file, blank and comment lines free; a function people can still follow.
  {
    files: ['**/*.js'],
    ignores: ['tests/**', 'eslint.config.js'],
    plugins: { sonarjs },
    rules: {
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'sonarjs/cognitive-complexity': ['error', 15],
      // S18: text people read goes through gettext; tests/i18n.test.js checks that it is translated.
      'no-restricted-syntax': [
        'error',
        ...[
          `Property[key.name=${UI_TEXT}] > :matches(Literal[value=/[A-Za-z]/], TemplateLiteral)`,
          `AssignmentExpression[left.property.name=${UI_TEXT}] > :matches(Literal[value=/[A-Za-z]/], TemplateLiteral)`,
          'CallExpression[callee.name="showMessage"] > :matches(Literal[value=/[A-Za-z]/], TemplateLiteral)',
        ].map((selector) => ({ selector, message: "Text people read goes through gettext: _('...') (S18)." })),
      ],
    },
  },
  {
    files: ['tests/**/*.js', 'scripts/**/*.js', 'eslint.config.js'],
    languageOptions: { globals: nodeGlobals },
  },
];
