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
NEXT_PUBLIC_BILLING_MODE=trial_bypass
```

`OPENAI_MODEL` is optional. The AI chat and store analysis return a clear
configuration error until `OPENAI_API_KEY` is set. Keep the OpenAI key
server-only; do not prefix it with `NEXT_PUBLIC_`.

### Subscription billing and WhatsApp digest

Set `NEXT_PUBLIC_BILLING_MODE` to `trial_bypass` to activate Growth/Scale
30-day trials without payment, or to `live` to enable hosted checkout. Live
checkout uses Razorpay for INR and Stripe for USD. Configure the corresponding
server-only credentials and webhook signing secrets before switching to live:

```text
NEXT_PUBLIC_SITE_URL=https://your-app.example
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
RAZORPAY_KEY_ID=your-razorpay-key-id
RAZORPAY_KEY_SECRET=your-server-only-razorpay-secret
RAZORPAY_WEBHOOK_SECRET=your-razorpay-webhook-signing-secret
STRIPE_SECRET_KEY=your-server-only-stripe-secret
STRIPE_WEBHOOK_SECRET=your-stripe-webhook-signing-secret
```

Configure both payment providers to send subscription events to
`/api/webhooks/payment`. Keep provider secrets server-only. Razorpay checkout
creates a monthly subscription with its first billing date 30 days later;
Stripe Checkout collects a payment method and starts a 30-day trial.

The dashboard digest setup saves the number to `profiles.whatsapp_number`.
The profile table must also include `plan_tier` and `trial_ends_at` for
subscription status synchronization. Add missing columns in Supabase if needed:

```sql
alter table public.profiles
  add column if not exists plan_tier text,
  add column if not exists trial_ends_at timestamptz,
  add column if not exists whatsapp_number text;
```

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
