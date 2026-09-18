# Database

Schema lives in `migrations/`, applied in filename order. Every schema change is a new file here, in the same PR as the code that needs it. Nothing is run by hand in the Supabase dashboard.

## History

The 54 migrations from March to August 2026 were originally run by hand against production rather than through the CLI, so production has no migration history table that matches this folder. On September 18, 2026 every migration was replayed in order against a clean Postgres 16 (`pnpm db:replay`) and all 54 applied without error once the SprintX seed migration was removed. That replayed schema is the baseline for staging and for `types/database.gen.ts`.

Before the first production deploy from `next`, run `supabase db pull` against production once, diff the result against `pnpm db:replay`'s output, and reconcile any drift with a forward migration. Known drift from the September 16 database assessment: production carries a `payments` table (empty, unused), an `attendee-photos` storage bucket, and four legacy tables with RLS off (`profiles`, `submissions`, `match_reasons`, `event_organizers`) that predate this schema and should be exported and dropped.

## Local replay

```bash
# a local Postgres 16 with pgvector; the shim in local/00-shim.sql stands in for the auth and storage schemas Supabase provides
PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres pnpm db:replay
DATABASE_URL=postgresql://postgres@127.0.0.1:5433/dream_replay pnpm db:types
```

`local/` is never applied to a real Supabase project.

## Seed

`seed.sql` creates one organizer (`organizer@example.com`), one draft event, and the host's own dreams and gives. Staging and local only.
