# Project Agent Rules (`siakad-madrasah`)

This repository uses React 19, TypeScript, Vite, Tailwind CSS v4, and Supabase.
Project-level skills are stored in `.agents/skills/` and are automatically discovered by Antigravity.

## Automatic Skill Usage (Required on Every Prompt)

Before planning, writing code, or answering implementation requests in this repository, check which of the skills below apply and activate them first (`lookup_skill` or read `.agents/skills/<name>/SKILL.md`):

1. **`frontend-design`** (`.agents/skills/frontend-design/SKILL.md`)
   - Use for **every** prompt that creates, edits, restyles, or designs UI, pages, dashboards, modals, forms, navigation, typography, colors, or layout.
   - Produce intentional, cohesive visual design tailored to `siakad-madrasah` rather than generic templates.

2. **`web-design-guidelines`** (`.agents/skills/web-design-guidelines/SKILL.md`)
   - Use whenever reviewing, auditing, or finalizing UI changes (accessibility, keyboard navigation, contrast, responsive behavior, form validation, UX states).
   - Always consult `.agents/skills/web-design-guidelines/references/command.md` during reviews.

3. **`supabase`** (`.agents/skills/supabase/SKILL.md`)
   - Use for **every** prompt involving Supabase client usage (`@supabase/supabase-js`), Auth, sessions, Storage, Edge Functions, Realtime, RLS debugging, or Supabase config.

4. **`supabase-postgres-best-practices`** (`.agents/skills/supabase-postgres-best-practices/SKILL.md`)
   - Use for **every** prompt that creates, alters, or reviews PostgreSQL schemas, migrations (`supabase/`), tables, columns, indexes, triggers, database functions, queries, or RLS policies.

If a prompt spans both frontend and backend/database work, activate all matching skills before implementing.
