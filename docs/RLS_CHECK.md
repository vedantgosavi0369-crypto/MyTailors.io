# Supabase RLS verification checklist

Run this check against a non-production Supabase project after applying the migrations.

1. Create two authenticated users, A and B.
2. As A, insert a profile, search, and feedback row using A's user id.
3. As B, query `profiles`, `searches`, and `feedback`; A's rows must not be returned.
4. As B, attempt to update and delete A's rows; each operation must affect zero rows or return an RLS error.
5. As an authenticated user, select garments and brand adjustments; reads should succeed.
6. As an authenticated user using the anon session, attempt to insert or update a garment; it must fail. Server-side service-role writes are the only intended write path.
7. Call `select public.delete_my_data()` as A and verify A's profiles, searches, and feedback are gone while B's rows remain.

The migration also validates that a search's `profile_id` belongs to the same `user_id` through a database trigger, preventing cross-tenant foreign-key references.
