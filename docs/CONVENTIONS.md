# Coding Conventions

## Naming Conventions

### Files

- **Convention**: kebab-case
- **Examples**: `user-profile.tsx`, `use-auth.ts`, `api-service.ts`

### Components

- **Convention**: PascalCase
- **Examples**: `UserProfile`, `SearchBar`, `NavigationMenu`

### Functions

- **Convention**: camelCase
- **Examples**: `getUserData`, `handleSubmit`, `formatDate`

### Constants

- **Convention**: SCREAMING_SNAKE_CASE
- **Examples**: `API_BASE_URL`, `MAX_RETRY_COUNT`, `DEFAULT_PAGE_SIZE`

### CSS Classes (in modules)

- **Convention**: camelCase
- **Examples**: `styles.container`, `styles.primaryButton`

## Code Style

### TypeScript

- No `any` type - use proper types
- Explicit return types on functions
- No unused variables or parameters
- Use nullish coalescing (`??`) over logical OR (`||`)
- Use optional chaining (`?.`)

### React

- Server Components by default
- Add `'use client'` only when needed
- No inline styles - use CSS Modules
- No inline functions in JSX
- Self-closing tags for elements without children

### Imports

- Use `@/` alias for internal imports
- Order: builtin > external > internal > relative
- Separate groups with blank lines

## Git Workflow

### Branch Naming

```
feature/description   - New features
bugfix/description    - Bug fixes
hotfix/description    - Critical fixes
release/vX.X.X        - Release branches
chore/description     - Maintenance
docs/description      - Documentation
```

### Commit Messages

Format: `type(scope): description`

Types:

- `feat` - New feature
- `fix` - Bug fix
- `docs` - Documentation
- `style` - Formatting
- `refactor` - Code refactoring
- `perf` - Performance
- `test` - Tests
- `chore` - Maintenance
- `revert` - Revert
- `build` - Build system
- `ci` - CI config

Examples:

```
feat(auth): add user login functionality
fix(api): resolve token refresh issue
docs(readme): update installation steps
```

## Component Structure

```tsx
// 1. Imports (grouped and ordered)
import { useState } from 'react';

import { Button } from '@/components/atoms/button';

import styles from './component.module.css';

// 2. Types/Interfaces
interface ComponentProps {
  title: string;
  onSubmit: () => void;
}

// 3. Component
export function Component({ title, onSubmit }: ComponentProps): React.ReactElement {
  // 4. Hooks
  const [state, setState] = useState(false);

  // 5. Event handlers
  const handleClick = (): void => {
    onSubmit();
  };

  // 6. Render
  return (
    <div className={styles.container}>
      <h1>{title}</h1>
      <Button onClick={handleClick}>Submit</Button>
    </div>
  );
}
```
