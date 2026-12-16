-- One row per drawing started, to count against the daily limits.
create table if not exists drawing_attempts (
  id uuid primary key,
  visitor_id uuid not null,
  created_at timestamptz not null default now()
);

create index if not exists drawing_attempts_created_at_idx on drawing_attempts (created_at);

-- What the attempt was: a drawing, or speech turned into text.
alter table drawing_attempts add column if not exists kind text not null default 'drawing';
