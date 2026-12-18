# Matvey Study

Personal academic organizer for a Navigation student at NU Odesa Maritime Academy.

## v0.1.0
- Responsive dashboard for desktop and mobile.
- Schedule, subjects, tasks and materials sections.
- Local demo task interactions (not yet persisted).
- Initial Supabase schema with row-level security.
- AI integration is planned; secrets are never stored in the client.

## Run locally
Requires Node.js 20.9+.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Supabase
1. Create a Supabase project.
2. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.
3. Run supabase/schema.sql in the Supabase SQL editor.
4. Authentication and persistence wiring are the next implementation step.

## Security
Never commit .env.local, service-role keys, or API secrets. Keep OPENAI_API_KEY server-side only. Enforce ownership with RLS and validate every AI tool action.
