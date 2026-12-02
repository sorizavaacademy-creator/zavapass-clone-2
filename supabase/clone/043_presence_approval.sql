-- 2026-12-02 DEV-02 안정화 (클론2에만 적용 · 운영 DB에는 적용하지 않음)
-- ① '지금 접속' 시각을 서버 시계로: 학생 기기가 자기 시계로 updated_at을 보내서, 기기 시계가 1분 넘게 틀리면 접속 중인데 '미접속'으로 보였음
-- ② 권한 신청(approval_requests): 학생이 신청할 때 상태·처리 칸을 마음대로 넣지 못하게 (예: status='approved'로 바로 넣기)
-- ③ approval-proof 저장소: 기간 종료자의 '새 기관 승인 요청' 캡처 업로드가 쓰는데 클론2에 없어 업로드가 실패했음 (비공개, 본인 폴더)

-- ① 접속 시각은 늘 서버 시각
create or replace function public.user_presence_now() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.user_presence_now() from public, anon, authenticated;
drop trigger if exists user_presence_now on public.user_presence;
create trigger user_presence_now before insert or update on public.user_presence
  for each row execute function public.user_presence_now();

-- ② 학생이 직접 넣는 신청은 늘 '제출됨'으로 (관리자·서버 함수는 그대로)
create or replace function public.approval_requests_guard() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    new.status := 'submitted'; new.admin_note := null; new.reviewed_at := null; new.reviewed_by := null; new.proof_deleted_at := null;
  end if;
  return new;
end $$;
revoke all on function public.approval_requests_guard() from public, anon, authenticated;
drop trigger if exists approval_requests_guard on public.approval_requests;
create trigger approval_requests_guard before insert on public.approval_requests
  for each row execute function public.approval_requests_guard();

-- ③ 승인 캡처 저장소 (비공개). 경로 = '<본인 id>/<시각>.<확장자>'
insert into storage.buckets (id, name, public, file_size_limit)
values ('approval-proof', 'approval-proof', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "approval-proof: 본인 올리기" on storage.objects;
create policy "approval-proof: 본인 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'approval-proof' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "approval-proof: 본인·관리자 읽기" on storage.objects;
create policy "approval-proof: 본인·관리자 읽기" on storage.objects for select to authenticated
  using (bucket_id = 'approval-proof' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "approval-proof: 관리자 지우기" on storage.objects;
create policy "approval-proof: 관리자 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'approval-proof' and public.is_admin());
