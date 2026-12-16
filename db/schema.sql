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
