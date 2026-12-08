# @serverpulse/shared

Shared abstract libs, hooks, and utilities for serverpulse (and other projects).

## Install

```sh
npm i @serverpulse/shared
# or, in this monorepo
"@serverpulse/shared": "workspace:*"
```

## Usage

```ts
import { cn, errors, useAsync, useToggle, helpers } from "@serverpulse/shared";
import { route, ok, idempotent } from "@serverpulse/shared";
import { createApi } from "@serverpulse/shared";
```

Subpath imports are also available (`@serverpulse/shared/errors`, `@serverpulse/shared/utils`, etc.).

## Modules

- `errors` — `AppError`, factories, `errorResponse`, `parseError`
- `api` — `route`, `ok`, `created`, `apiFetch`, `apiCall`, result helpers
- `idempotency` — `idempotent`
- `client` — `createApi`
- `onboarding-core` / `onboarding-react` — framework-free onboarding engine
- `use-async`, `use-mobile`, `use-auth`, `use-toggle`, `use-debounce`, `use-previous`, `use-local-storage`
- `utils` — `cn`, stream helpers
- `helpers` — `sleep`, `clamp`, `unique`, `chunk`, `groupBy`, `pick`, `omit`, `slugify`, `capitalize`, `withTimeout`, `retry`, `isBrowser`, `isServer`
- `dashboard` — formatting, status, trends, time ranges
- `auth-client` — better-auth client with passkey
- `onboarding` snapshot helpers