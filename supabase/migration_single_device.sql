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
