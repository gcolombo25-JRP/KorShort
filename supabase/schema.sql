-- ============================================================================
-- KorShort (코리아 숏트랙) — 전용 Supabase 스키마 (korshort)
-- 공용 Supabase 프로젝트 내 기존 스키마(public, chef_pop, lett_100)와 완전 격리
-- ============================================================================

create schema if not exists korshort;

grant usage on schema korshort to anon, authenticated, service_role;

create table if not exists korshort.lap_records (
  id bigint generated always as identity primary key,
  player_id text not null check (char_length(player_id) between 8 and 80),
  nickname text not null default '국가대표' check (char_length(btrim(nickname)) between 1 and 16),
  distance_m integer not null check (distance_m in (500, 1000, 1500)),
  time_ms integer not null check (time_ms between 5000 and 600000),
  best_lap_ms integer not null check (best_lap_ms between 3000 and 120000),
  control_mode text not null check (control_mode in ('gyro', 'keyboard', 'touch')),
  created_at timestamptz not null default now()
);

create index if not exists idx_korshort_lap_records_distance_time
  on korshort.lap_records (distance_m, time_ms asc);

alter table korshort.lap_records enable row level security;

drop policy if exists "korshort_lap_records_select" on korshort.lap_records;
create policy "korshort_lap_records_select"
  on korshort.lap_records for select
  to anon, authenticated
  using (true);

drop policy if exists "korshort_lap_records_insert" on korshort.lap_records;
create policy "korshort_lap_records_insert"
  on korshort.lap_records for insert
  to anon, authenticated
  with check (true);
