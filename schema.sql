-- Run once in Supabase SQL Editor. Never expose the service-role key in the browser.
create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_email text,
  chat_id text not null,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) <= 6000),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_created_idx on public.chat_messages(created_at desc);
create index if not exists chat_messages_user_chat_idx on public.chat_messages(user_id,chat_id,created_at);
alter table public.chat_messages enable row level security;
-- No direct client policies. Express verifies Supabase access tokens and uses service role server-side.
