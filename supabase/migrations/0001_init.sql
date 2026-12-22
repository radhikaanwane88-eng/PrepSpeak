-- =====================================================================
-- HireSense AI — Supabase Postgres Schema + Row Level Security (RLS)
-- Org-scoped multi-tenant isolation, RBAC (admin, recruiter, viewer),
-- immutable hash-chained audit log, retention policies, deletion flow.
-- =====================================================================

create extension if not exists "pgcrypto";

create type user_role as enum ('admin', 'recruiter', 'viewer');
create type hiring_decision as enum ('pending', 'shortlisted', 'rejected');
create type interview_status as enum ('scheduled', 'in_progress', 'completed', 'invalidated');
create type risk_level as enum ('LOW', 'MEDIUM', 'HIGH');

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  retention_days integer not null default 90 check (retention_days between 7 and 730),
  allow_accommodation_relaxation boolean not null default true,
  demo_mode_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table org_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null, -- maps to auth.users(id)
  email text not null,
  full_name text not null,
  role user_role not null default 'viewer',
  created_at timestamptz not null default now(),
  unique (org_id, user_id)
);

create table candidates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  full_name text not null,
  email text not null,
  role_title text not null,
  masked_label text not null,
  resume_claims jsonb not null default '[]'::jsonb,
  skills_target jsonb not null default '[]'::jsonb,
  language text not null default 'en' check (language in ('en', 'hi')),
  accommodation_enabled boolean not null default false,
  accommodation_notes text,
  created_at timestamptz not null default now()
);

create table interviews (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  candidate_id uuid not null references candidates(id) on delete cascade,
  room_name text not null unique,
  status interview_status not null default 'scheduled',
  language text not null default 'en' check (language in ('en', 'hi')),
  difficulty integer not null default 2 check (difficulty between 1 and 5),
  started_at timestamptz,
  ended_at timestamptz,
  duration_sec integer not null default 0,
  recording_ref text, -- encrypted storage object key; signed URLs only
  egress_id text,
  bandwidth_mode text not null default 'hd_video' check (bandwidth_mode in ('hd_video', 'sd_video', 'audio_only')),
  liveness_verified boolean not null default false,
  baseline_selfie_ref text,
  accommodation_enabled boolean not null default false,
  overall_score numeric(4,2) not null default 0,
  masked_score numeric(4,2) not null default 0,
  unmasked_score numeric(4,2) not null default 0,
  risk_score numeric(5,4) not null default 0,
  risk_level risk_level not null default 'LOW',
  decision hiring_decision not null default 'pending',
  decision_by uuid references org_members(id),
  decision_note text,
  decision_at timestamptz,
  created_at timestamptz not null default now()
);

create table magic_links (
  id uuid primary key default gen_random_uuid(),
  jti text not null unique,
  org_id uuid not null references organizations(id) on delete cascade,
  interview_id uuid not null references interviews(id) on delete cascade,
  candidate_id uuid not null references candidates(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  invalidated_at timestamptz,
  active_session_id text,
  bound_device_hash text,
  bound_ip_hash text,
  rejoin_count integer not null default 0,
  rejoin_log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table consents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  interview_id uuid not null references interviews(id) on delete cascade,
  candidate_id uuid not null references candidates(id) on delete cascade,
  video_accepted boolean not null check (video_accepted = true),
  audio_accepted boolean not null check (audio_accepted = true),
  screen_accepted boolean not null check (screen_accepted = true),
  proctoring_accepted boolean not null check (proctoring_accepted = true),
  retention_days_acknowledged integer not null,
  plain_language_version text not null default '1.0',
  ip_hash text not null,
  accepted_at timestamptz not null default now()
);

create table interview_turns (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  interview_id uuid not null references interviews(id) on delete cascade,
  turn_index integer not null,
  timestamp_sec integer not null default 0,
  question_id text not null,
  variant_seed text not null,
  question_type text not null,
  skill text not null,
  difficulty integer not null check (difficulty between 1 and 5),
  language text not null check (language in ('en', 'hi')),
  question_text text not null,
  answer_text text not null,
  response_latency_ms integer not null default 0,
  barge_in_count integer not null default 0,
  evaluation jsonb not null, -- masked evaluator output only
  created_at timestamptz not null default now()
);

create table proctoring_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  interview_id uuid not null references interviews(id) on delete cascade,
  event_type text not null,
  weight numeric(4,3) not null check (weight between 0 and 1),
  confidence numeric(4,3) not null check (confidence between 0 and 1),
  offset_sec integer not null default 0,
  details text not null,
  evidence_snapshot_ref text, -- encrypted blob key
  candidate_explanation text,
  explained_at timestamptz,
  non_penalizing boolean not null default false,
  created_at timestamptz not null default now()
);

create table score_overrides (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  interview_id uuid not null references interviews(id) on delete cascade,
  skill text not null,
  previous_score numeric(4,2) not null,
  new_score numeric(4,2) not null,
  reason text not null,
  overridden_by uuid not null references org_members(id),
  created_at timestamptz not null default now()
);

create table deletion_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  candidate_id uuid references candidates(id) on delete set null,
  email text not null,
  reason text not null,
  status text not null default 'received' check (status in ('received', 'in_review', 'completed')),
  requested_at timestamptz not null default now(),
  processed_at timestamptz
);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  actor_id text not null,
  actor_email text not null,
  actor_role text not null,
  action text not null,
  resource_type text not null,
  resource_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  ip_hash text not null,
  prev_hash text not null,
  entry_hash text not null,
  created_at timestamptz not null default now()
);

-- Enforce immutability of audit_logs at the database layer
create or replace function prevent_audit_mutation()
returns trigger as $$
begin
  raise exception 'audit_logs is immutable: % is forbidden', tg_op;
end;
$$ language plpgsql;

create trigger trg_audit_no_update
before update or delete on audit_logs
for each row execute function prevent_audit_mutation();

-- Helper functions for RLS org scoping & RBAC
create or replace function current_org_ids()
returns setof uuid as $$
  select org_id from org_members where user_id = auth.uid();
$$ language sql security definer stable;

create or replace function has_org_role(target_org uuid, allowed user_role[])
returns boolean as $$
  select exists (
    select 1 from org_members
    where org_id = target_org
      and user_id = auth.uid()
      and role = any(allowed)
  );
$$ language sql security definer stable;

-- Enable RLS on all tenant tables
alter table organizations enable row level security;
alter table org_members enable row level security;
alter table candidates enable row level security;
alter table interviews enable row level security;
alter table magic_links enable row level security;
alter table consents enable row level security;
alter table interview_turns enable row level security;
alter table proctoring_events enable row level security;
alter table score_overrides enable row level security;
alter table deletion_requests enable row level security;
alter table audit_logs enable row level security;

-- Read policies (org-scoped for any member)
create policy org_read on organizations for select using (id in (select current_org_ids()));
create policy org_update_admin on organizations for update using (has_org_role(id, array['admin']::user_role[]));

create policy members_read on org_members for select using (org_id in (select current_org_ids()));
create policy members_manage_admin on org_members for all using (has_org_role(org_id, array['admin']::user_role[]));

create policy candidates_read on candidates for select using (org_id in (select current_org_ids()));
create policy candidates_write on candidates for all using (has_org_role(org_id, array['admin', 'recruiter']::user_role[]));

create policy interviews_read on interviews for select using (org_id in (select current_org_ids()));
create policy interviews_write on interviews for all using (has_org_role(org_id, array['admin', 'recruiter']::user_role[]));

create policy magic_links_read on magic_links for select using (org_id in (select current_org_ids()));
create policy magic_links_write on magic_links for all using (has_org_role(org_id, array['admin', 'recruiter']::user_role[]));

create policy consents_read on consents for select using (org_id in (select current_org_ids()));
create policy turns_read on interview_turns for select using (org_id in (select current_org_ids()));
create policy events_read on proctoring_events for select using (org_id in (select current_org_ids()));

create policy overrides_read on score_overrides for select using (org_id in (select current_org_ids()));
create policy overrides_insert on score_overrides for insert with check (has_org_role(org_id, array['admin', 'recruiter']::user_role[]));

create policy deletions_read on deletion_requests for select using (has_org_role(org_id, array['admin', 'recruiter']::user_role[]));
create policy audit_read on audit_logs for select using (has_org_role(org_id, array['admin', 'recruiter']::user_role[]));
create policy audit_insert on audit_logs for insert with check (org_id in (select current_org_ids()));
