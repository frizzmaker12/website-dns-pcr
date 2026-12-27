-- Migrasi Pastikan Admin Bisa Menghapus Baris di Tabel exam_results (Supabase)
-- Jalankan di: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Aman dijalankan berulang kali (idempotent), tidak menghapus data yang sudah ada.

drop policy if exists "exam_results_admin_delete" on public.exam_results;
create policy "exam_results_admin_delete" on public.exam_results
  for delete using (public.is_admin());

create or replace function public.admin_delete_exam_result(p_result_id bigint)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Khusus admin';
  end if;
  delete from public.exam_results where id = p_result_id;
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

revoke execute on function public.admin_delete_exam_result(bigint) from public, anon;
grant execute on function public.admin_delete_exam_result(bigint) to authenticated;
