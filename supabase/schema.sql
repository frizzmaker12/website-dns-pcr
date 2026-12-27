-- Schema Supabase (PostgreSQL) + Row Level Security (RLS) untuk Portal LPK
-- Jalankan seluruh isi file ini di: Supabase Dashboard -> SQL Editor -> New query -> Run

-- 1. Profil pengguna (terhubung ke auth.users bawaan Supabase Auth — password aman & ter-hash)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  role text not null default 'student' check (role in ('admin', 'student')),
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now()
);

-- 2. Akses kategori per siswa (mis. 'pm', 'kaigo', dst.)
create table if not exists public.user_categories (
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id text not null,
  granted_at timestamptz not null default now(),
  primary key (user_id, category_id)
);

-- 3. Hasil ujian & kotoba
create table if not exists public.exam_results (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id text not null default 'pm',
  mode text not null default 'Ujian' check (mode in ('Ujian', 'Kotoba', 'Belajar')),
  part_label text not null,
  correct_count integer not null default 0,
  total_count integer not null default 0,
  score_pct smallint not null default 0 check (score_pct >= 0 and score_pct <= 100),
  duration_sec integer not null default 0,
  violations integer not null default 0,
  finished_at timestamptz not null default now()
);

create index if not exists idx_exam_results_user on public.exam_results(user_id);
create index if not exists idx_exam_results_category on public.exam_results(category_id);
create index if not exists idx_exam_results_score on public.exam_results(score_pct);
create index if not exists idx_exam_results_finished on public.exam_results(finished_at desc);

-- 4. Helper cek role admin (SECURITY DEFINER mencegah infinite recursion di RLS)
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

-- 5. Otomatis buat baris profiles + akses default 'pm' saat admin menambahkan user di Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, role, status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    lower(new.email),
    'student',
    'active'
  )
  on conflict (id) do nothing;

  insert into public.user_categories (user_id, category_id)
  values (new.id, 'pm')
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Cabut hak eksekusi publik RPC untuk fungsi SECURITY DEFINER
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 6. Aktifkan Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.user_categories enable row level security;
alter table public.exam_results enable row level security;

-- Policies: profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles
  for update using (public.is_admin());

-- Policies: user_categories
drop policy if exists "user_categories_select_own_or_admin" on public.user_categories;
create policy "user_categories_select_own_or_admin" on public.user_categories
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "user_categories_admin_all" on public.user_categories;
create policy "user_categories_admin_all" on public.user_categories
  for all using (public.is_admin()) with check (public.is_admin());

-- Policies: exam_results
drop policy if exists "exam_results_select_own_or_admin" on public.exam_results;
create policy "exam_results_select_own_or_admin" on public.exam_results
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "exam_results_insert_own" on public.exam_results;
create policy "exam_results_insert_own" on public.exam_results
  for insert with check (auth.uid() = user_id);

drop policy if exists "exam_results_admin_delete" on public.exam_results;
create policy "exam_results_admin_delete" on public.exam_results
  for delete using (public.is_admin());

-- Setelah menambahkan akun admin lewat Authentication -> Users -> Add user,
-- jalankan SQL ini (ganti email):
--   update public.profiles set role = 'admin' where email = 'admin@lpk.id';

-- Migrasi Kunci Login 1 Perangkat (Single-Device Session) untuk Supabase
-- Jalankan di: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Aman dijalankan berulang kali (idempotent), tidak menghapus data yang sudah ada.

alter table public.profiles
  add column if not exists active_session_id text,
  add column if not exists active_session_at timestamptz;

-- 1. Klaim sesi saat login (ditolak jika sudah aktif di perangkat lain < 12 jam; admin bebas multi-device)
create or replace function public.claim_device_session(p_session_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_cur_sid text;
  v_cur_at timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;

  select role, active_session_id, active_session_at
    into v_role, v_cur_sid, v_cur_at
  from public.profiles
  where id = v_uid
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'profile_not_found');
  end if;

  -- Admin diizinkan login di lebih dari 1 perangkat
  if v_role = 'admin' then
    return jsonb_build_object('ok', true, 'admin_bypass', true);
  end if;

  -- Tolak jika ada sesi perangkat lain yang masih aktif dalam 12 jam terakhir
  if v_cur_sid is not null
     and v_cur_sid <> p_session_id
     and v_cur_at is not null
     and v_cur_at > now() - interval '12 hours' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'session_active_other_device',
      'active_since', v_cur_at
    );
  end if;

  update public.profiles
     set active_session_id = p_session_id,
         active_session_at = now()
   where id = v_uid;

  return jsonb_build_object('ok', true);
end;
$$;

-- 2. Lepas sesi saat user klik Logout
create or replace function public.release_device_session(p_session_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return false;
  end if;

  update public.profiles
     set active_session_id = null,
         active_session_at = null
   where id = auth.uid()
     and (active_session_id = p_session_id or p_session_id is null);

  return true;
end;
$$;

-- 3. Khusus Admin: reset paksa sesi siswa (jika siswa lupa logout / HP mati / ganti HP)
create or replace function public.admin_reset_device_session(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Khusus admin';
  end if;

  update public.profiles
     set active_session_id = null,
         active_session_at = null
   where id = p_user_id;

  return true;
end;
$$;

revoke execute on function public.claim_device_session(text) from public, anon;
revoke execute on function public.release_device_session(text) from public, anon;
revoke execute on function public.admin_reset_device_session(uuid) from public, anon;

grant execute on function public.claim_device_session(text) to authenticated;
grant execute on function public.release_device_session(text) to authenticated;
grant execute on function public.admin_reset_device_session(uuid) to authenticated;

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

-- Migrasi Kunci 1x Simulasi Ujian per Kategori & Reset oleh Admin (Supabase)
-- Jalankan di: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Aman dijalankan berulang kali (idempotent), tidak menghapus data atau nilai lama.

alter table public.profiles
  add column if not exists exam_unlocks jsonb not null default '{}'::jsonb;

create or replace function public.admin_reset_exam_lock(
  p_user_id uuid,
  p_category_id text default 'all'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cat text := lower(coalesce(nullif(trim(p_category_id), ''), 'all'));
  v_now text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_patch jsonb;
  v_updated jsonb;
begin
  if not public.is_admin() then
    raise exception 'Khusus admin';
  end if;

  if v_cat = 'all' then
    v_patch := jsonb_build_object('pm', v_now, 'konstruksi', v_now, 'jft', v_now);
  else
    if v_cat = 'kanji-jft' then v_cat := 'jft'; end if;
    if v_cat not in ('pm', 'konstruksi', 'jft') then
      raise exception 'Kategori tidak dikenal: %', v_cat;
    end if;
    v_patch := jsonb_build_object(v_cat, v_now);
  end if;

  update public.profiles
     set exam_unlocks = coalesce(exam_unlocks, '{}'::jsonb) || v_patch
   where id = p_user_id
   returning exam_unlocks into v_updated;

  if not found then
    raise exception 'Profil siswa tidak ditemukan';
  end if;

  return jsonb_build_object('ok', true, 'exam_unlocks', v_updated);
end;
$$;

revoke execute on function public.admin_reset_exam_lock(uuid, text) from public, anon;
grant execute on function public.admin_reset_exam_lock(uuid, text) to authenticated;
