create table waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  source text not null default 'web',
  created_at timestamptz not null default now(),
  invited_at timestamptz
);

alter table waitlist enable row level security;
