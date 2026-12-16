-- When a globe was taken down with "npm run globes hide". Empty while it's
-- public. A hidden globe keeps its row and picture, so it can be shown again.
alter table drawings add column if not exists hidden_at timestamptz;
