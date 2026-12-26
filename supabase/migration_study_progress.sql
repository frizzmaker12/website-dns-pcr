-- Migrasi Penyimpanan Progres Mode Belajar per Akun (Supabase)
-- Jalankan di: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Aman dijalankan berulang kali (idempotent), tidak menghapus data yang sudah ada.
-- Tidak dikirim ke Google Sheets (khusus akun siswa di Supabase).

create table if not exists public.study_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id text not null,
  packet_id text not null,
  answers jsonb not null default '{}'::jsonb,
  wrong_keys jsonb not null default '[]'::jsonb,
  last_index integer not null default 0,
  total_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, category_id, packet_id)
);

create index if not exists idx_study_progress_user_cat
  on public.study_progress(user_id, category_id);

alter table public.study_progress enable row level security;

drop policy if exists "study_progress_select_own_or_admin" on public.study_progress;
create policy "study_progress_select_own_or_admin" on public.study_progress
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "study_progress_insert_own" on public.study_progress;
create policy "study_progress_insert_own" on public.study_progress
  for insert with check (auth.uid() = user_id);

drop policy if exists "study_progress_update_own" on public.study_progress;
create policy "study_progress_update_own" on public.study_progress
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "study_progress_delete_own_or_admin" on public.study_progress;
create policy "study_progress_delete_own_or_admin" on public.study_progress
  for delete using (auth.uid() = user_id or public.is_admin());
