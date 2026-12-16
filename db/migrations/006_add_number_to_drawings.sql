-- The number in a globe's title, "Globe #7". Counted up as globes are made and
-- never changed or used again, so deleting one leaves the others' alone.
create sequence if not exists drawings_number_seq as integer;

alter table drawings add column if not exists number integer;

-- Globes from before this column, oldest first.
update drawings
set number = earlier.number
from (
  select id, (select coalesce(max(number), 0) from drawings)
    + row_number() over (order by created_at, id) as number
  from drawings
  where number is null
) as earlier
where drawings.id = earlier.id;

-- Carries on after the highest number so far, including any since deleted.
select setval(
  'drawings_number_seq',
  greatest(
    (select coalesce(max(number), 0) + 1 from drawings),
    (select last_value + case when is_called then 1 else 0 end from drawings_number_seq)
  ),
  false
);

alter table drawings alter column number set default nextval('drawings_number_seq');

alter table drawings alter column number set not null;

create unique index if not exists drawings_number_idx on drawings (number);
