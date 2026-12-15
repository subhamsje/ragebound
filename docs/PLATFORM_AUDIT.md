# Platform Forensic Audit

## Architecture
- **Frontend**: React 19 + TypeScript + Vite 8 + Zustand 5 (`src/components/`, `src/store/gameStore.ts`)
- **Backend / Database / Realtime**: Supabase (`@supabase/supabase-js` v2.120.1)
  - Auth: `supabase.auth` (username mapped to `@ragebound.local` or linked Gmail)
  - Tables: `player_progress`, `chat_messages`, `friend_requests`, `servers`, `server_members`, `channels`, `invitations`, `message_reactions`, `notifications`, `blocked_users`
  - Realtime: `postgres_changes` on `chat_messages`

## Identified Defects & Status
- **[P0 - RESOLVED]** `player_progress`, `chat_messages`, `friend_requests` returned HTTP 403 due to missing `GRANT`s -> Fixed via `GRANT SELECT, INSERT, UPDATE, DELETE` to `anon, authenticated`.
- **[P1 - RESOLVED]** `findUserByUsername` failed due to restrictive `SELECT` RLS on `player_progress` -> Fixed via `Authenticated users can look up usernames` policy.
- **[P1 - RESOLVED]** Level 8 dropping ceilings were `90px` tall (`> 88px` max jump height) -> Reduced to `64px`.
- **[P2 - OPEN]** `ProfileModal` currently saves bio/status/colors to `localStorage` rather than a `user_profiles` column in PostgreSQL.
- **[P2 - OPEN]** `message_reactions`, `notifications`, and `blocked_users` tables exist in Supabase but are not yet wired into `DiscordShell.tsx`.
