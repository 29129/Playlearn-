create table if not exists public.learning_games (
 id uuid primary key,
 title text not null,
 game jsonb not null,
 source_path text not null,
 created_at timestamptz not null default now()
);
alter table public.learning_games enable row level security;
revoke all on public.learning_games from anon, authenticated;
grant select,insert,delete on public.learning_games to service_role;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('playlearn-sources','playlearn-sources',false,2097152,array['text/plain','application/pdf'])
on conflict (id) do nothing;

create table if not exists public.generation_quota (
 window_start timestamptz primary key,
 requests integer not null default 0
);
alter table public.generation_quota enable row level security;
revoke all on public.generation_quota from anon, authenticated;
grant select,insert,update on public.generation_quota to service_role;
create or replace function public.reserve_generation()
returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 insert into public.generation_quota(window_start,requests) values(date_trunc('hour',now()),1)
 on conflict(window_start) do update set requests=generation_quota.requests+1
 where generation_quota.requests < 60 returning requests into n;
 return n is not null;
end $$;
revoke all on function public.reserve_generation() from public,anon,authenticated;
grant execute on function public.reserve_generation() to service_role;