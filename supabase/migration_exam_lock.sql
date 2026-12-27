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
