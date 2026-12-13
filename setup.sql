create table if not exists sk_apps(id bigint generated always as identity primary key,name text,psn text,note text,status text default 'جديد',at timestamptz default now());
create table if not exists sk_log(id bigint generated always as identity primary key,name text,what text,at timestamptz default now());
create table if not exists sk_members(unit text primary key,name text,rank text);
alter table sk_members add column if not exists pin text default lpad(floor(random()*1000000)::int::text,6,'0'),add column if not exists points int default 0,add column if not exists warns int default 0,add column if not exists on_at timestamptz,add column if not exists off_at timestamptz;
alter table sk_apps enable row level security;alter table sk_log enable row level security;alter table sk_members enable row level security;
create or replace function sk_visit(p_name text) returns void language sql security definer set search_path=public as $$ insert into sk_log(name,what) values(left(p_name,40),'دخل الموقع') $$;
create or replace function sk_apply(p_name text,p_psn text,p_note text) returns void language sql security definer set search_path=public as $$ insert into sk_apps(name,psn,note) values(left(p_name,40),left(p_psn,40),left(p_note,500)); insert into sk_log(name,what) values(left(p_name,40),'قدّم على العسكرية') $$;
create or replace function sk_roster() returns json language sql security definer set search_path=public as $$ select coalesce(json_agg(json_build_object('unit',unit,'name',name,'rank',rank,'points',points,'on_at',on_at,'off_at',off_at)),'[]') from sk_members $$;
drop function if exists sk_duty(text,text,boolean);
create or replace function sk_duty(p_unit text,p_in boolean) returns json language plpgsql security definer set search_path=public as $$
declare m sk_members; gain int;
begin
 select * into m from sk_members where unit=p_unit for update;
 if not found then perform pg_sleep(1); return to_json('اسمك مو موجود في الجدول'::text); end if;
 gain:=coalesce(floor(least(extract(epoch from now()-m.on_at),43200)/1800)*2,0);
 if p_in then
  if m.on_at>now()-interval '12 hours' then return to_json('أنت مسجل دخول من قبل'::text); end if;
  update sk_members set points=points+gain,on_at=now() where unit=p_unit;
 else
  if m.on_at is null then return to_json('ما سجلت دخول'::text); end if;
  update sk_members set points=points+gain,on_at=null,off_at=now() where unit=p_unit;
 end if;
 insert into sk_log(name,what) values(m.name,case when p_in then 'بصمة دخول' else 'بصمة خروج' end);
 return to_json('ok'::text);
end $$;
create or replace function sk_admin(p_code text,p_action text,p_data jsonb) returns json language plpgsql security definer set search_path=public as $$
begin
 if md5(p_code)<>'20948d8517df03c3f542259cbaee96b2' then perform pg_sleep(1); raise exception 'الكود غير صحيح'; end if;
 if p_action in ('accept','add') then
  if exists(select 1 from sk_members where unit=p_data->>'unit') then raise exception 'اليونت مشغول'; end if;
  insert into sk_members(unit,name,rank) values(p_data->>'unit',p_data->>'name',p_data->>'rank');
  update sk_apps set status='مقبول '||(p_data->>'unit') where id=(p_data->>'id')::bigint;
 elsif p_action='points' then
  update sk_members set points=points+(p_data->>'delta')::int where unit=p_data->>'unit';
  insert into sk_log(name,what) select name,'نقاط '||(p_data->>'delta')||' · '||coalesce(p_data->>'why','') from sk_members where unit=p_data->>'unit';
 elsif p_action in ('rank','warn','unwarn','fire') then
  insert into sk_log(name,what) select name,case p_action when 'rank' then 'تغيير الرتبة من '||rank||' إلى '||(p_data->>'rank') when 'warn' then 'تحذير عسكري رقم '||(warns+1) when 'unwarn' then 'سحب تحذير' else 'فصل من العسكرية' end||coalesce(' · '||(p_data->>'why'),'') from sk_members where unit=p_data->>'unit';
  if p_action='rank' then update sk_members set rank=p_data->>'rank' where unit=p_data->>'unit';
  elsif p_action='warn' then update sk_members set warns=warns+1 where unit=p_data->>'unit';
  elsif p_action='unwarn' then update sk_members set warns=greatest(warns-1,0) where unit=p_data->>'unit';
  else delete from sk_members where unit=p_data->>'unit';
  end if;
 elsif p_action='reject' then update sk_apps set status='مرفوض' where id=(p_data->>'id')::bigint;
 elsif p_action='remove' then delete from sk_members where unit=p_data->>'unit';
 end if;
 return json_build_object(
  'apps',(select coalesce(json_agg(a order by a.id desc),'[]') from sk_apps a),
  'roster',(select coalesce(json_agg(m),'[]') from sk_members m),
  'log',(select coalesce(json_agg(l order by l.id desc),'[]') from (select * from sk_log order by id desc limit 100) l));
end $$;
