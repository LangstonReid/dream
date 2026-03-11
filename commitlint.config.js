module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Type must be one of the following
    'type-enum': [
      2,
      'always',
      [
        'feat', // New feature
        'fix', // Bug fix
        'docs', // Documentation
        'style', // Formatting, no code change
        'refactor', // Code refactoring
        'perf', // Performance improvement
        'test', // Tests
        'chore', // Maintenance
        'revert', // Revert changes
        'build', // Build system
        'ci', // CI configuration
      ],
    ],

    // Type must be lowercase
    'type-case': [2, 'always', 'lower-case'],

    // Type cannot be empty
    'type-empty': [2, 'never'],

    // Subject must be lowercase
    'subject-case': [2, 'always', 'lower-case'],

    // Subject cannot be empty
    'subject-empty': [2, 'never'],

    // Subject cannot end with period
    'subject-full-stop': [2, 'never', '.'],

    // Header max length
    'header-max-length': [2, 'always', 72],

    // Body max line length
    'body-max-line-length': [2, 'always', 100],

    // Footer max line length
    'footer-max-line-length': [2, 'always', 100],
  },
};
