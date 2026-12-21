-- Run in the intended Supabase project after confirming its identity.
-- Do NOT store actual unlisted video IDs in this public repository.
create table public.kakomon_member_videos (
  id bigint generated always as identity primary key,
  title text not null,
  kind text not null check (kind in ('playlist','video')),
  youtube_id text not null check (youtube_id ~ '^[A-Za-z0-9_-]{10,100}$'),
  year_label text,
  subject_label text,
  section_label text,
  sort_order int not null default 0
);
alter table public.kakomon_member_videos enable row level security;
revoke all on public.kakomon_member_videos from anon, authenticated;
grant select on public.kakomon_member_videos to authenticated;
create policy "Signed-in members can read the video catalog"
  on public.kakomon_member_videos for select to authenticated
  using ((select auth.uid()) is not null and coalesce((select auth.jwt()) ->> 'is_anonymous','false') = 'false');
