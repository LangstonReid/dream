# Setup Guide

## Prerequisites

- Node.js 18.17 or later
- npm 9+ or yarn or pnpm

## Installation

1. Clone the repository:

   ```bash
   git clone <repository-url>
   cd nextjs-boilerplate
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Setup environment variables:

   ```bash
   cp .env.example .env.local
   ```

4. Run the development server:

   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

| Script                 | Description                          |
| ---------------------- | ------------------------------------ |
| `npm run dev`          | Start development server             |
| `npm run build`        | Build for production                 |
| `npm run start`        | Start production server              |
| `npm run lint`         | Run ESLint                           |
| `npm run lint:fix`     | Run ESLint with auto-fix             |
| `npm run format`       | Format code with Prettier            |
| `npm run format:check` | Check code formatting                |
| `npm run type-check`   | Run TypeScript type checking         |
| `npm run validate`     | Run all checks (types, lint, format) |

## IDE Setup

### VS Code

Recommended extensions:

- ESLint
- Prettier - Code formatter
- TypeScript and JavaScript Language Features

Settings (`.vscode/settings.json`):

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  }
}
```

## Troubleshooting

### ESLint errors on save

Make sure ESLint extension is installed and enabled.

### Husky hooks not running

Run `npm run prepare` to reinstall Husky hooks.

### TypeScript errors

Run `npm run type-check` to see all type errors.
