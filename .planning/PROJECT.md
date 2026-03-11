# Next.js Boilerplate Project

## Overview

This is a production-ready Next.js boilerplate with strict linting, type enforcement, and best practices. Use this as a starting point for new projects.

## Tech Stack

- **Framework**: Next.js 16+ (App Router)
- **Language**: TypeScript (Strict Mode)
- **Styling**: CSS Modules
- **State Management**: React Query (TanStack Query)
- **Linting**: ESLint with custom rules
- **Formatting**: Prettier
- **Git Hooks**: Husky + lint-staged
- **Commit Convention**: Commitlint (Conventional Commits)

## Architecture

### Atomic Design Pattern

```
src/components/
├── atoms/       # Basic building blocks (Button, Input, Label)
├── molecules/   # Simple component groups (SearchBar, FormField)
├── organisms/   # Complex components (Header, Footer, Sidebar)
└── templates/   # Page layouts
```

### Folder Structure

```
src/
├── app/              # Next.js App Router (pages, layouts)
├── components/       # UI components (Atomic Design)
├── lib/              # Utilities, hooks, constants
├── services/         # API services
├── types/            # TypeScript definitions
├── styles/           # Global styles and CSS modules
└── providers/        # Context providers (React Query, etc.)
```

## Coding Standards

### Naming Conventions

| Type        | Convention           | Example                   |
| ----------- | -------------------- | ------------------------- |
| Files       | kebab-case           | `user-profile.tsx`        |
| Components  | PascalCase           | `UserProfile`             |
| Functions   | camelCase            | `getUserData`             |
| Constants   | SCREAMING_SNAKE_CASE | `API_BASE_URL`            |
| CSS Modules | kebab-case           | `user-profile.module.css` |

### Rules Enforced

- No console statements on frontend
- No dead code or unused files
- No emoji in code
- No inline styles (use CSS Modules)
- No inline functions in JSX
- Maximum line length: 500 characters
- Strict TypeScript (no `any`, explicit return types)

## Git Workflow

### Branch Naming

```
feature/description
bugfix/description
hotfix/description
release/vX.X.X
chore/description
docs/description
```

### Commit Messages

```
type: subject

Types: feat, fix, docs, style, refactor, perf, test, chore, revert, build, ci
```

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Run linting
npm run lint

# Run type checking
npm run type-check

# Format code
npm run format

# Validate all (types + lint + format)
npm run validate

# Build for production
npm run build
```

## Scripts

| Script         | Description                  |
| -------------- | ---------------------------- |
| `dev`          | Start development server     |
| `build`        | Build for production         |
| `start`        | Start production server      |
| `lint`         | Run ESLint                   |
| `lint:fix`     | Run ESLint with auto-fix     |
| `format`       | Format code with Prettier    |
| `format:check` | Check code formatting        |
| `type-check`   | Run TypeScript type checking |
| `validate`     | Run all validation checks    |
