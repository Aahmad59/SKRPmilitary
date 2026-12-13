create table sk_apps(id bigint generated always as identity primary key,name text,psn text,note text,status text default 'جديد',at timestamptz default now());
create table sk_log(id bigint generated always as identity primary key,name text,what text,at timestamptz default now());
create table sk_members(unit text primary key,name text,rank text);
alter table sk_apps enable row level security;alter table sk_log enable row level security;alter table sk_members enable row level security;
create function sk_visit(p_name text) returns void language sql security definer set search_path=public as $$ insert into sk_log(name,what) values(left(p_name,40),'دخل الموقع') $$;
create function sk_apply(p_name text,p_psn text,p_note text) returns void language sql security definer set search_path=public as $$ insert into sk_apps(name,psn,note) values(left(p_name,40),left(p_psn,40),left(p_note,500)); insert into sk_log(name,what) values(left(p_name,40),'قدّم على العسكرية') $$;
create function sk_roster() returns json language sql security definer set search_path=public as $$ select coalesce(json_agg(m),'[]') from sk_members m $$;
create function sk_admin(p_code text,p_action text,p_data jsonb) returns json language plpgsql security definer set search_path=public as $$
begin
 if md5(p_code)<>'20948d8517df03c3f542259cbaee96b2' then perform pg_sleep(1); raise exception 'الكود غير صحيح'; end if;
 if p_action in ('accept','add') then
  if exists(select 1 from sk_members where unit=p_data->>'unit') then raise exception 'اليونت مشغول'; end if;
  insert into sk_members values(p_data->>'unit',p_data->>'name',p_data->>'rank');
  update sk_apps set status='مقبول '||(p_data->>'unit') where id=(p_data->>'id')::bigint;
 elsif p_action='reject' then update sk_apps set status='مرفوض' where id=(p_data->>'id')::bigint;
 elsif p_action='remove' then delete from sk_members where unit=p_data->>'unit';
 end if;
 return json_build_object(
  'apps',(select coalesce(json_agg(a order by a.id desc),'[]') from sk_apps a),
  'roster',(select coalesce(json_agg(m),'[]') from sk_members m),
  'log',(select coalesce(json_agg(l order by l.id desc),'[]') from (select * from sk_log order by id desc limit 100) l));
end $$;
