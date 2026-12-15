create table if not exists public.anonymous_feedback (
  id uuid primary key default gen_random_uuid(),
  feedback text not null check (char_length(btrim(feedback)) between 10 and 2000)
);

alter table public.anonymous_feedback enable row level security;

revoke all on table public.anonymous_feedback from anon, authenticated;
grant insert on table public.anonymous_feedback to anon;
grant all on table public.anonymous_feedback to service_role;

drop policy if exists "Anyone can submit anonymous feedback" on public.anonymous_feedback;
create policy "Anyone can submit anonymous feedback"
  on public.anonymous_feedback
  for insert
  to anon
  with check (char_length(btrim(feedback)) between 10 and 2000);
