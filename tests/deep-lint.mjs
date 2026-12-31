export default [
  {
    files: ['**/*.js', '**/*.mjs'],
    rules: {
      'no-unreachable': 'error',
      'no-duplicate-case': 'error',
      'no-dupe-args': 'error',
      'no-dupe-keys': 'error',
      'no-const-assign': 'error',
      'no-func-assign': 'error',
      'no-self-assign': 'error',
      'no-unsafe-finally': 'error',
      'no-async-promise-executor': 'error',
      'no-fallthrough': 'error',
      'no-unsafe-optional-chaining': 'error',
      'valid-typeof': 'error',
      'no-loss-of-precision': 'error',
      'no-sparse-arrays': 'error',
      'no-cond-assign': 'error',
      'no-eval': 'error',
    },
  },
]
