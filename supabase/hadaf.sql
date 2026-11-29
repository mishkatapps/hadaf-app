-- «هدف»: حفظ اختيارات كل مستخدم (البطولات والفرق والإعدادات) في حسابه
-- يُشغَّل مرة واحدة من Supabase ← SQL Editor. جدول مستقل لا يمسّ جداول «تواصل» (tw_).
create table if not exists public.hd_profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  state      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.hd_profiles enable row level security;

drop policy if exists hd_profiles_select on public.hd_profiles;
drop policy if exists hd_profiles_insert on public.hd_profiles;
drop policy if exists hd_profiles_update on public.hd_profiles;
drop policy if exists hd_profiles_delete on public.hd_profiles;

-- كل مستخدم يرى ويعدّل صفّه فقط
create policy hd_profiles_select on public.hd_profiles for select to authenticated using (auth.uid() = user_id);
create policy hd_profiles_insert on public.hd_profiles for insert to authenticated with check (auth.uid() = user_id);
create policy hd_profiles_update on public.hd_profiles for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy hd_profiles_delete on public.hd_profiles for delete to authenticated using (auth.uid() = user_id);

revoke all on public.hd_profiles from anon;
grant select, insert, update, delete on public.hd_profiles to authenticated;
