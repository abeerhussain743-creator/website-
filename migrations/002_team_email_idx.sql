create index if not exists workspace_members_email_idx
  on workspace_members (lower(email));
