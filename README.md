# CoFounder.ai

An AI co-founder command center for ecommerce store operations.

## Setup

Install dependencies and run the development server:

```bash
npm install
npm run dev
```

Configure these environment variables in `.env.local`:

```text
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
OPENAI_API_KEY=your-server-side-openai-api-key
OPENAI_MODEL=gpt-4o-mini
```

`OPENAI_MODEL` is optional. The AI chat and store analysis return a clear
configuration error until `OPENAI_API_KEY` is set. Keep the OpenAI key
server-only; do not prefix it with `NEXT_PUBLIC_`.

## Supabase stores table

The app expects a `stores` table with one store per authenticated user. Run
this SQL in the Supabase SQL editor:

```sql
create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  store_name text not null,
  platform text not null check (
    platform in ('Shopify', 'WooCommerce', 'Amazon', 'Demo Store')
  ),
  store_url text,
  api_token text,
  created_at timestamptz not null default now()
);

alter table public.stores enable row level security;

create policy "Users can view their own store"
  on public.stores for select
  using (auth.uid() = user_id);

create policy "Users can add their own store"
  on public.stores for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own store"
  on public.stores for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```

Store API tokens are saved in the owner-protected row and are not selected by
the dashboard or sent to the AI endpoint. Use read-only platform credentials.
For production, consider encrypting store credentials at rest with a
server-managed key and using a server-side connection flow.

## Current integration scope

The Demo Store displays labeled sample sales and marketing figures, and its
approval buttons simulate an action without changing an external store.
Shopify, WooCommerce, and Amazon credentials can be saved, but live analytics
and platform write actions still require platform-specific API integrations.
