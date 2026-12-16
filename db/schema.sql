-- One row per generated picture. The picture itself lives in Vercel Blob.
create table if not exists drawings (
  id uuid primary key,
  idea text not null,
  model text not null,
  image_url text not null,
  media_type text not null,
  created_at timestamptz not null default now()
);

create index if not exists drawings_created_at_idx on drawings (created_at desc);


-- The browser a picture belongs to. Empty on pictures from before this was
-- recorded, which are kept but not listed for anyone.
alter table drawings add column if not exists visitor_id uuid;

create index if not exists drawings_visitor_idx on drawings (visitor_id, created_at desc);

-- One row per drawing started, to count against the daily limits.
create table if not exists drawing_attempts (
  id uuid primary key,
  visitor_id uuid not null,
  created_at timestamptz not null default now()
);

create index if not exists drawing_attempts_created_at_idx on drawing_attempts (created_at);

-- What the attempt was: a drawing, or speech turned into text.
alter table drawing_attempts add column if not exists kind text not null default 'drawing';
