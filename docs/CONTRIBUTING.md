# Contributing Guide

## Getting Started

1. Fork the repository
2. Clone your fork
3. Create a new branch following naming conventions
4. Make your changes
5. Submit a pull request

## Development Workflow

### 1. Create a Branch

```bash
git checkout -b feature/your-feature-name
```

### 2. Make Changes

- Follow the coding conventions in [CONVENTIONS.md](./CONVENTIONS.md)
- Write tests for new functionality
- Update documentation if needed

### 3. Validate Your Changes

```bash
npm run validate
```

This runs:

- TypeScript type checking
- ESLint
- Prettier format check

### 4. Commit Your Changes

```bash
git add .
git commit -m "feat: add your feature description"
```

The commit will be validated by commitlint.

### 5. Push and Create PR

```bash
git push origin feature/your-feature-name
```

## Pull Request Guidelines

- Keep PRs focused on a single feature or fix
- Update tests and documentation
- Ensure all checks pass
- Request review from maintainers

## Code Review Process

1. **AI Review**: When you open a PR, Gemini AI automatically reviews your code against the project conventions
2. At least one human approval required
3. All CI checks must pass (type-check, lint, format, build)
4. No merge conflicts
5. Documentation updated if needed

### AI PR Review

Every pull request automatically receives an AI code review powered by Gemini. The review checks:

- **Convention Compliance**: File naming, component naming, import aliases, etc.
- **Code Quality**: Clean code, error handling, DRY principles
- **Security**: No hardcoded secrets, input validation, XSS prevention
- **Performance**: Re-renders, memoization opportunities, bundle size
- **Best Practices**: React/Next.js patterns, Server vs Client components

The AI review comment will be posted on your PR and updated when you push new commits.

### CI Checks

The following checks run on every PR:

- `npm run type-check` - TypeScript validation
- `npm run lint` - ESLint rules
- `npm run format:check` - Prettier formatting
- `npm run build` - Production build test

## Reporting Issues

When reporting issues, please include:

- Clear description of the problem
- Steps to reproduce
- Expected vs actual behavior
- Environment details (OS, Node version, etc.)
