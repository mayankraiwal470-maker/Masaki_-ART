-- Run in Supabase SQL Editor. The service-role key is used only by server.js.
create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_email text,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) <= 6000),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_created_at_idx on public.chat_messages (created_at desc);
create index if not exists chat_messages_user_id_idx on public.chat_messages (user_id, created_at desc);
alter table public.chat_messages enable row level security;
-- No anon/authenticated policies: clients cannot read or write this table directly.
-- Express verifies Supabase access tokens and uses the server-only service-role key.
