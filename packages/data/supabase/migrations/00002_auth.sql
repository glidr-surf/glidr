create table user_identities (
  provider text not null,
  subject text not null,
  profile_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (provider, subject)
);

create index user_identities_profile_id_idx on user_identities (profile_id);

alter table user_identities enable row level security;

create policy "user_identities: read own" on user_identities
  for select using (auth.uid() = profile_id);

create policy "user_identities: insert own supabase" on user_identities
  for insert with check (
    auth.uid() = profile_id
    and provider = 'supabase'
    and subject = auth.uid()::text
  );

create policy "profiles: insert own row" on profiles
  for insert with check (auth.uid() = id);
