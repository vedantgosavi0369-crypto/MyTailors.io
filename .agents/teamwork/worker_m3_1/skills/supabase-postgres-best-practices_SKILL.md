# Supabase Postgres Best Practices Skill Copy
Source: C:\Users\vedan\.gemini\config\plugins\supabase\skills\supabase-postgres-best-practices\SKILL.md

Key rules:
- Query performance: ensure appropriate indexing, foreign keys, correct data types.
- Security & RLS: RLS on user tables (user_id matching auth.uid()), explicit TO authenticated.
- Data access patterns: proper types (e.g. UUIDs matching UUID columns).
