-- The browser a picture belongs to. Empty on pictures from before this was
-- recorded, which are kept but not listed for anyone.
alter table drawings add column if not exists visitor_id uuid;

create index if not exists drawings_visitor_idx on drawings (visitor_id, created_at desc);
