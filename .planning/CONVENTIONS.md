# Coding Conventions

## File Naming

All files must use **kebab-case** (lowercase with hyphens).

```
user-profile.tsx       # Components
use-auth.ts           # Hooks
api-service.ts        # Services
button.module.css     # CSS Modules
```

## Component Naming

Components must use **PascalCase**.

```tsx
// Good
export function UserProfile(): JSX.Element {}
export function SearchBar(): JSX.Element {}

// Bad
export function userProfile(): JSX.Element {}
export function search_bar(): JSX.Element {}
```

## Function Naming

Functions must use **camelCase**.

```tsx
// Good
function getUserData(): User {}
function handleSubmit(): void {}

// Bad
function GetUserData(): User {}
function handle_submit(): void {}
```

## Constants

Constants must use **SCREAMING_SNAKE_CASE** (all caps with underscores).

```tsx
// Good
export const API_BASE_URL = 'https://api.example.com';
export const MAX_RETRY_COUNT = 3;
export const DEFAULT_PAGE_SIZE = 10;

// Bad
export const apiBaseUrl = 'https://api.example.com';
export const maxRetryCount = 3;
```

## CSS Modules

Always use CSS Modules for styling. No inline styles allowed.

```tsx
// Good
import styles from './button.module.css';

function Button(): JSX.Element {
  return <button className={styles.button}>Click me</button>;
}

// Bad - No inline styles
function Button(): JSX.Element {
  return <button style={{ color: 'red' }}>Click me</button>;
}
```

## No Console Statements

Console statements are not allowed in frontend code.

```tsx
// Bad
console.log('debug');
console.error('error');

// Use proper logging service instead
```

## No Inline Functions in JSX

Avoid defining functions inline in JSX.

```tsx
// Good
function Component(): JSX.Element {
  const handleClick = (): void => {
    // logic
  };

  return <button onClick={handleClick}>Click</button>;
}

// Bad
function Component(): JSX.Element {
  return (
    <button
      onClick={() => {
        /* logic */
      }}
    >
      Click
    </button>
  );
}
```

## TypeScript Strict Mode

- No `any` type allowed
- Explicit return types required
- No unused variables or parameters
- No implicit returns

```tsx
// Good
function getUser(id: string): User {
  return { id, name: 'John' };
}

// Bad
function getUser(id: any) {
  return { id, name: 'John' };
}
```

## Import Aliases

Use `@/` prefix for all internal imports.

```tsx
// Good
import { Button } from '@/components/atoms/button';
import { useAuth } from '@/lib/hooks/use-auth';
import { API_BASE_URL } from '@/lib/constants';

// Bad
import { Button } from '../../../components/atoms/button';
```

## Dynamic Imports

Use `next/dynamic` for heavy components.

```tsx
import dynamic from 'next/dynamic';

const HeavyComponent = dynamic(() => import('@/components/organisms/heavy-component'), {
  loading: () => <p>Loading...</p>,
});
```

## Server Components (Default)

Components are Server Components by default in the App Router. Only add `'use client'` when necessary.

```tsx
// Server Component (default) - no directive needed
export function ServerComponent(): JSX.Element {
  return <div>Server rendered</div>;
}

// Client Component - requires directive
('use client');

export function ClientComponent(): JSX.Element {
  const [state, setState] = useState(false);
  return <div>Client rendered</div>;
}
```

## Maximum Line Length

Maximum line length is **500 characters**. Break long lines appropriately.

## No Dead Code

- Remove unused imports
- Remove unused variables
- Remove unused functions
- Remove commented-out code
- Remove unused files

## No Emoji in Code

Do not use emoji in code, comments, or strings (except user-facing content if explicitly required).

```tsx
// Bad
const MESSAGE = 'Success! ✨';
// Good idea! 🎉

// Good
const MESSAGE = 'Success!';
// Good idea!
```

## Commit Messages

Follow Conventional Commits format:

```
type(scope): subject

body (optional)

footer (optional)
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `revert`, `build`, `ci`

## Branch Naming

```
feature/add-user-authentication
bugfix/fix-login-redirect
hotfix/critical-security-patch
release/v1.0.0
chore/update-dependencies
docs/add-api-documentation
```
