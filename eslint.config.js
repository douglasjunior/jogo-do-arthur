import eslint from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import { defineConfig, globalIgnores } from 'eslint/config';
import importPlugin from 'eslint-plugin-import';
import globals from 'globals';
import { existsSync, readdirSync } from 'node:fs';
import tseslint from 'typescript-eslint';


const modulesDir = 'packages/server/src/modules';
const moduleNames = existsSync(modulesDir)
  ? readdirSync(modulesDir, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name)
  : [];

const foreignAdapterZones = moduleNames.flatMap(owner => moduleNames
  .filter(other => other !== owner)
  .map(other => ({
    target: `${modulesDir}/${owner}`,
    from: `${modulesDir}/${other}/adapters`,
    message: `A module never reaches into another module's adapters: depend on its port (the owning module's *.module.ts binds the adapter) and import ${other}'s port from ports/.`,
  })));

const useCaseZones = moduleNames.map(name => ({
  target: `${modulesDir}/${name}/use-cases`,
  from: `${modulesDir}/${name}/adapters`,
  message: 'A use case depends on ports, never on adapters: inject the port with @Inject(IMyPort); the module binds the adapter.',
}));

const layerZones = moduleNames.flatMap(name => [
  ...['ports', 'models'].flatMap(folder => ['adapters', 'use-cases', 'handlers', 'services'].map(layer => ({
    target: `${modulesDir}/${name}/${folder}`,
    from: `${modulesDir}/${name}/${layer}`,
    message: `${folder}/ describes contracts and data and never depends on ${layer}/: move what it needs into ports/ or models/, or invert the dependency through a port.`,
  }))),
]);

const testFiles = ['**/*.spec.ts', '**/*.e2e-spec.ts', '**/testing/**', 'packages/server/test/**'];

const testImportPatterns = [
  {
    group: ['**/*.spec', '**/*.spec.*', '**/*.e2e-spec*', '**/testing/**', '**/test/**'],
    message: 'Production code never imports specs, stubs or fixtures: keep them in the spec that needs them, or move the code out of testing/ when production needs it.',
  },
];

export default defineConfig([
  globalIgnores([
    '**/node_modules/',
    'packages/game/',
    'packages/*/dist/',
    'packages/*/coverage/',
    '**/.eslintcache/',
    '**/.tsbuildinfo/',
    'privado/',
  ]),
  {
    settings: {
      'import/resolver': {
        typescript: {
          project: ['packages/server/tsconfig.json'],
          conditionNames: ['source', 'types', 'import', 'default'],
        },
      },
    },
  },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  tseslint.configs.stylistic,
  stylistic.configs.recommended,
  importPlugin.flatConfigs.recommended,
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      '@stylistic/operator-linebreak': ['error', 'before', { overrides: { '=': 'after' } }],
      '@stylistic/switch-colon-spacing': ['error', { after: true, before: false }],
      '@stylistic/indent': ['error', 2, { SwitchCase: 1 }],
      '@stylistic/brace-style': ['error', '1tbs', { allowSingleLine: true }],
      '@stylistic/member-delimiter-style': [
        'error',
        {
          multiline: { delimiter: 'semi', requireLast: true },
          singleline: { delimiter: 'semi', requireLast: false },
        },
      ],
      '@stylistic/semi': ['error', 'always'],
      '@stylistic/quote-props': ['error', 'as-needed'],
      '@stylistic/comma-dangle': ['error', 'always-multiline'],
      '@stylistic/no-multiple-empty-lines': ['error', { max: 2, maxEOF: 1, maxBOF: 0 }],
      '@stylistic/function-paren-newline': ['error', 'multiline-arguments'],
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/consistent-type-definitions': ['off'],
      '@typescript-eslint/consistent-type-imports': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          args: 'all',
          argsIgnorePattern: '^_',
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
      'object-shorthand': ['error'],
      indent: 'off',
      'array-bracket-newline': ['error', { multiline: true }],
      'comma-dangle': 'off',
      'no-multi-spaces': 'error',
      'object-curly-newline': [
        'error',
        {
          ObjectExpression: { multiline: true, consistent: true },
          ObjectPattern: { multiline: true, consistent: true },
          ImportDeclaration: { multiline: true, consistent: true },
          ExportDeclaration: { multiline: true, consistent: true },
        },
      ],
      'object-curly-spacing': ['error', 'always'],
      'space-in-parens': ['error', 'never'],
      'space-infix-ops': 'error',
      'import/order': [
        'error',
        {
          groups: [
            ['builtin', 'external'],
            'parent',
            'sibling',
            'index',
          ],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      'import/no-unresolved': [
        'error',
        { ignore: ['^/'] },
      ],
      'import/newline-after-import': ['error', { count: 2 }],
      'import/enforce-node-protocol-usage': ['error', 'always'],
      'import/extensions': [
        'error',
        'ignorePackages',
        {
          js: 'always',
          mjs: 'always',
          cjs: 'always',
          ts: 'never',
        },
      ],
    },
  },
  {
    files: ['packages/server/src/**/*.ts'],
    rules: {
      'import/no-restricted-paths': [
        'error', {
          zones: [
            ...layerZones,
            ...useCaseZones,
            ...foreignAdapterZones,
          ],
        },
      ],
    },
  },
  {
    files: ['packages/server/src/**/*.ts'],
    ignores: testFiles,
    rules: {
      'no-restricted-imports': ['error', { patterns: testImportPatterns }],
    },
  },
  {
    files: ['packages/server/src/**/index.ts'],
    rules: {
      'no-restricted-syntax': [
        'error', {
          selector: 'Program',
          message: 'Barrel files (index.ts) are banned: delete this file and import each symbol from the file that defines it.',
        },
      ],
    },
  },
  {
    files: ['**/*.spec.ts', '**/*.e2e-spec.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...[
          'CallExpression[callee.name="it"]',
          'CallExpression[callee.object.name="it"]',
          'CallExpression[callee.callee.object.name="it"]',
        ].flatMap(test => [
          {
            selector: `${test} > Literal.arguments:first-child[value!=/^should /]`,
            message: 'A test name starts with "should" followed by the expected behavior.',
          },
          {
            selector: `${test} > TemplateLiteral.arguments:first-child > TemplateElement.quasis:first-child[value.raw!=/^should /]`,
            message: 'A test name starts with "should" followed by the expected behavior.',
          },
        ]),
      ],
    },
  },
]);
