# Project Documentation

## Overview

This is a production-ready Next.js boilerplate with strict linting, type enforcement, and industry best practices.

## Tech Stack

| Technology  | Version | Purpose                         |
| ----------- | ------- | ------------------------------- |
| Next.js     | 16+     | React framework with App Router |
| TypeScript  | 5+      | Type-safe JavaScript            |
| React Query | 5+      | Server state management         |
| ESLint      | 9+      | Code linting                    |
| Prettier    | 3+      | Code formatting                 |
| Husky       | 9+      | Git hooks                       |
| Commitlint  | 19+     | Commit message linting          |

## Features

- Server Components by default
- Strict TypeScript configuration
- CSS Modules for styling
- Atomic Design pattern for components
- Conventional Commits enforcement
- Branch naming validation
- Pre-commit linting with lint-staged
- Import alias with `@/` prefix

## Project Structure

```
.
├── docs/                   # Project documentation
├── .planning/              # Planning documents
├── .husky/                 # Git hooks
├── public/                 # Static assets
└── src/
    ├── app/                # Next.js App Router
    ├── components/         # UI Components (Atomic Design)
    │   ├── atoms/          # Basic elements
    │   ├── molecules/      # Component groups
    │   ├── organisms/      # Complex sections
    │   └── templates/      # Page layouts
    ├── lib/                # Utilities
    │   ├── constants/      # App constants
    │   ├── hooks/          # Custom hooks
    │   └── utils/          # Helper functions
    ├── providers/          # React Context providers
    ├── services/           # API services
    ├── styles/             # Global styles
    └── types/              # TypeScript definitions
```

## Environment Variables

Create a `.env.local` file with:

```env
NEXT_PUBLIC_API_URL=http://localhost:3000/api
```

## Getting Started

See [SETUP.md](./SETUP.md) for installation instructions.
