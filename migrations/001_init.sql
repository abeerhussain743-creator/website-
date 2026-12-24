-- Workspaces (tenant)
create table if not exists workspaces (
  id text primary key,
  owner_sub text not null,
  name text not null,
  slug text not null unique,
  company_size text,
  industry text,
  timezone text not null default 'UTC',
  onboarding_step int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workspaces_owner_idx on workspaces (owner_sub);

create table if not exists workspace_members (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  user_sub text not null,
  email text not null,
  name text not null,
  role text not null check (role in ('owner', 'admin', 'member', 'viewer')),
  status text not null default 'active' check (status in ('active', 'invited', 'disabled')),
  created_at timestamptz not null default now(),
  unique (workspace_id, user_sub)
);

create index if not exists workspace_members_user_idx on workspace_members (user_sub);

create table if not exists contacts (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  email text not null,
  first_name text,
  last_name text,
  company text,
  title text,
  phone text,
  status text not null default 'active' check (status in ('active', 'unsubscribed', 'bounced', 'suppressed')),
  lead_score int not null default 0,
  tags text[] not null default '{}',
  custom jsonb not null default '{}',
  last_contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, email)
);

create index if not exists contacts_workspace_idx on contacts (workspace_id);
create index if not exists contacts_company_idx on contacts (workspace_id, company);

create table if not exists pipelines (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists pipeline_stages (
  id text primary key,
  pipeline_id text not null references pipelines(id) on delete cascade,
  name text not null,
  position int not null,
  color text not null default '#64748b'
);

create table if not exists deals (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  pipeline_id text not null references pipelines(id) on delete cascade,
  stage_id text not null references pipeline_stages(id),
  contact_id text references contacts(id) on delete set null,
  title text not null,
  value_cents int not null default 0,
  currency text not null default 'USD',
  probability int not null default 20,
  owner_name text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists deals_workspace_idx on deals (workspace_id);

create table if not exists campaigns (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  name text not null,
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'completed', 'archived')),
  goal text,
  audience_filter jsonb not null default '{}',
  sent_count int not null default 0,
  open_count int not null default 0,
  reply_count int not null default 0,
  bounce_count int not null default 0,
  started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists campaigns_workspace_idx on campaigns (workspace_id);

create table if not exists sequences (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  campaign_id text references campaigns(id) on delete set null,
  name text not null,
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists sequence_steps (
  id text primary key,
  sequence_id text not null references sequences(id) on delete cascade,
  position int not null,
  step_type text not null check (step_type in ('email', 'wait', 'condition', 'task')),
  subject text,
  body text,
  wait_days int,
  metadata jsonb not null default '{}'
);

create table if not exists email_accounts (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  email text not null,
  display_name text not null,
  provider text not null check (provider in ('gmail', 'outlook', 'smtp', 'demo')),
  status text not null default 'connected' check (status in ('connected', 'disconnected', 'warming', 'error')),
  daily_limit int not null default 40,
  sent_today int not null default 0,
  warmup_enabled boolean not null default true,
  health_score int not null default 85,
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);

create table if not exists domains (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  domain text not null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'failed')),
  spf boolean not null default false,
  dkim boolean not null default false,
  dmarc boolean not null default false,
  reputation int not null default 70,
  created_at timestamptz not null default now(),
  unique (workspace_id, domain)
);

create table if not exists threads (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  contact_id text references contacts(id) on delete set null,
  subject text not null,
  status text not null default 'open' check (status in ('open', 'snoozed', 'closed', 'archived')),
  priority text not null default 'normal' check (priority in ('urgent', 'high', 'normal', 'low')),
  folder text not null default 'inbox' check (folder in ('inbox', 'later', 'newsletters', 'receipts', 'sent')),
  unread boolean not null default true,
  ai_summary text,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists threads_workspace_folder_idx on threads (workspace_id, folder, last_message_at desc);

create table if not exists messages (
  id text primary key,
  thread_id text not null references threads(id) on delete cascade,
  workspace_id text not null references workspaces(id) on delete cascade,
  direction text not null check (direction in ('inbound', 'outbound')),
  from_email text not null,
  from_name text,
  to_email text not null,
  body_text text not null,
  body_html text,
  sent_at timestamptz not null default now(),
  is_draft boolean not null default false
);

create index if not exists messages_thread_idx on messages (thread_id, sent_at);

create table if not exists drafts (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  thread_id text references threads(id) on delete cascade,
  to_email text not null,
  subject text not null,
  body text not null,
  tone text not null default 'professional',
  ai_generated boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'sent', 'discarded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists ai_personas (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  name text not null,
  voice text not null,
  sample_output text,
  status text not null default 'ready' check (status in ('draft', 'ready', 'archived')),
  created_at timestamptz not null default now()
);

create table if not exists ai_strategies (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  title text not null,
  summary text not null,
  proposal jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table if not exists rules (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  name text not null,
  description text,
  trigger_when text not null,
  action text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists activity_log (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  actor_sub text,
  actor_name text,
  action text not null,
  entity_type text,
  entity_id text,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists activity_workspace_idx on activity_log (workspace_id, created_at desc);

create table if not exists notifications (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  user_sub text not null,
  title text not null,
  body text not null,
  kind text not null default 'info',
  href text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists approvals (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  title text not null,
  description text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requester_name text,
  created_at timestamptz not null default now()
);

create table if not exists suppressions (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  email text not null,
  reason text not null,
  source text not null default 'manual',
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);

create table if not exists imports (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  filename text not null,
  status text not null default 'pending' check (status in ('pending', 'mapping', 'processing', 'completed', 'failed')),
  total_rows int not null default 0,
  success_rows int not null default 0,
  error_rows int not null default 0,
  mapping jsonb not null default '{}',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists settings (
  workspace_id text primary key references workspaces(id) on delete cascade,
  sending_window_start int not null default 9,
  sending_window_end int not null default 17,
  track_opens boolean not null default true,
  track_clicks boolean not null default true,
  unsubscribe_footer boolean not null default true,
  integrations jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists monthly_reports (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  period text not null,
  summary text not null,
  metrics jsonb not null default '{}',
  experiments jsonb not null default '[]',
  created_at timestamptz not null default now()
);
