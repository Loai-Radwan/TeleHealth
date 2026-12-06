-- Run once in the Supabase SQL Editor to save private AI chat history.
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New chat',
  messages jsonb not null default '[]'::jsonb check (jsonb_typeof(messages) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_conversations_user_updated_idx
  on public.ai_conversations (user_id, updated_at desc);

alter table public.ai_conversations enable row level security;

drop policy if exists "Users can view own AI chats" on public.ai_conversations;
create policy "Users can view own AI chats"
  on public.ai_conversations for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create own AI chats" on public.ai_conversations;
create policy "Users can create own AI chats"
  on public.ai_conversations for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own AI chats" on public.ai_conversations;
create policy "Users can update own AI chats"
  on public.ai_conversations for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own AI chats" on public.ai_conversations;
create policy "Users can delete own AI chats"
  on public.ai_conversations for delete to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.ai_conversations to authenticated;

