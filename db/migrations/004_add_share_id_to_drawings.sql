-- The random code in a globe's link. Anyone who has it can open that globe,
-- so it's separate from the ids. The database makes one for every row.
alter table drawings add column if not exists share_id text not null
  default left(replace(gen_random_uuid()::text, '-', ''), 12);

create unique index if not exists drawings_share_id_idx on drawings (share_id);
