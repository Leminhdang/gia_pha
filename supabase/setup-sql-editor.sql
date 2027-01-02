BEGIN;

-- 001_genealogy.sql
create extension if not exists unaccent with schema extensions;
create table public.profiles(id uuid primary key references auth.users, full_name text not null default '', avatar_path text, created_at timestamptz default now(), updated_at timestamptz default now());
create table public.family_trees(id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 150), slug text unique not null default gen_random_uuid()::text, description text, logo_path text, root_member_id uuid, owner_id uuid not null references auth.users, visibility text not null default 'private' check (visibility='private'), settings jsonb not null default '{}', created_at timestamptz default now(), updated_at timestamptz default now());
create table public.family_tree_users(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, user_id uuid not null references auth.users, role text not null check(role in ('owner','admin','editor','viewer')), status text not null default 'active' check(status in ('active','suspended')), created_at timestamptz default now(), unique(family_tree_id,user_id));
create table public.family_branches(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, parent_branch_id uuid, name text not null, description text, sort_order int not null default 0, created_at timestamptz default now(), updated_at timestamptz default now(), unique(family_tree_id,id), unique(family_tree_id,name), foreign key(family_tree_id,parent_branch_id) references public.family_branches(family_tree_id,id));
create table public.members(
 id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, branch_id uuid,
 full_name text not null check(length(trim(full_name)) between 1 and 150), normalized_name text not null default '', nickname text, alternate_name text,
 gender text not null default 'unknown' check(gender in ('male','female','unknown')),
 living_status text not null default 'unknown' check(living_status in ('living','deceased','unknown')),
 birth_date date, birth_year int check(birth_year between 1 and 9999), birth_date_precision text not null default 'unknown' check(birth_date_precision in ('exact','month','year','approximate','unknown')),
 death_date date, death_year int check(death_year between 1 and 9999), death_date_precision text not null default 'unknown' check(death_date_precision in ('exact','month','year','approximate','unknown')),
 birthplace text, hometown text, occupation text, avatar_path text, biography text, notes text, burial_place text, source_note text,
 generation_override int check(generation_override > 0), generation_reason text, sibling_order int check(sibling_order > 0),
 privacy_level text not null default 'family' check(privacy_level in ('family','editors')),
 created_by uuid references auth.users, updated_by uuid references auth.users,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
 check(generation_override is null or length(trim(coalesce(generation_reason,''))) > 0),
 check(avatar_path is null or split_part(avatar_path,'/',1)=family_tree_id::text),
 unique(family_tree_id,id), foreign key(family_tree_id,branch_id) references public.family_branches(family_tree_id,id)
);
alter table public.family_trees add foreign key(id,root_member_id) references public.members(family_tree_id,id);
create table public.member_private_details(member_id uuid primary key, family_tree_id uuid not null, phone text, email text, current_address text, private_notes text, foreign key(family_tree_id,member_id) references public.members(family_tree_id,id));
create table public.family_unions(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, relationship_status text not null default 'partnered' check(relationship_status in ('partnered','married','divorced','unknown')), start_date date, end_date date, notes text, created_at timestamptz default now(), updated_at timestamptz default now(), unique(family_tree_id,id));
create table public.union_participants(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null, union_id uuid not null, member_id uuid not null, unique(union_id,member_id), foreign key(family_tree_id,union_id) references public.family_unions(family_tree_id,id), foreign key(family_tree_id,member_id) references public.members(family_tree_id,id));
create table public.parent_child_relationships(
 id uuid primary key default gen_random_uuid(), family_tree_id uuid not null, parent_id uuid not null, child_id uuid not null, union_id uuid,
 relationship_type text not null default 'biological' check(relationship_type in ('biological','adoptive','step','guardian','unknown')),
 notes text, created_at timestamptz default now(), updated_at timestamptz default now(),
 check(parent_id<>child_id), unique(parent_id,child_id,relationship_type),
 foreign key(family_tree_id,parent_id) references public.members(family_tree_id,id), foreign key(family_tree_id,child_id) references public.members(family_tree_id,id),
 foreign key(family_tree_id,union_id) references public.family_unions(family_tree_id,id),
 foreign key(union_id,parent_id) references public.union_participants(union_id,member_id)
);
create table public.family_events(
 id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, title text not null, kind text not null default 'gathering' check(kind in ('gathering','memorial','birthday','new_year','other')),
 event_date date, lunar_day int check(lunar_day between 1 and 30), lunar_month int check(lunar_month between 1 and 12), lunar_year int check(lunar_year between 1 and 9999), lunar_leap boolean not null default false, annual boolean not null default false,
 reminder_days int not null default 7 check(reminder_days in (1,3,7,30)), description text, created_at timestamptz default now(), updated_at timestamptz default now(),
 check((event_date is not null and lunar_day is null and lunar_month is null and lunar_year is null and not lunar_leap) or (event_date is null and lunar_day is not null and lunar_month is not null and (annual or lunar_year is not null)))
);
create table public.member_events(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null, member_id uuid not null, title text not null, kind text not null check(kind in ('birth','death','memorial','wedding','other')), event_date date, date_precision text default 'unknown', lunar_day int check(lunar_day between 1 and 30), lunar_month int check(lunar_month between 1 and 12), lunar_year int check(lunar_year>0), lunar_leap boolean default false, annual boolean not null default false, created_at timestamptz default now(), updated_at timestamptz default now(), foreign key(family_tree_id,member_id) references public.members(family_tree_id,id));
create table public.media(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, storage_path text unique not null, name text not null, mime_type text not null, description text, taken_on date, album text, attribution text, deleted_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now(), check(split_part(storage_path,'/',1)=family_tree_id::text), unique(family_tree_id,id));
create table public.member_media(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null, member_id uuid not null, media_id uuid not null, unique(member_id,media_id), foreign key(family_tree_id,member_id) references public.members(family_tree_id,id), foreign key(family_tree_id,media_id) references public.media(family_tree_id,id));
create table public.family_articles(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, title text not null, category text not null, body text not null, created_at timestamptz default now(), updated_at timestamptz default now());
create table public.sources(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, title text not null, citation text, media_id uuid, created_at timestamptz default now(), updated_at timestamptz default now(), unique(family_tree_id,id), foreign key(family_tree_id,media_id) references public.media(family_tree_id,id));
create table public.member_sources(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null, member_id uuid not null, source_id uuid not null, fact text, foreign key(family_tree_id,member_id) references public.members(family_tree_id,id), foreign key(family_tree_id,source_id) references public.sources(family_tree_id,id));
create table public.invitations(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, token_hash bytea unique not null, email text not null, role text not null check(role in ('admin','editor','viewer')), expires_at timestamptz not null, accepted_at timestamptz, created_at timestamptz default now());
create table public.notifications(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, user_id uuid not null references auth.users, message text not null, read_at timestamptz, created_at timestamptz default now());
create table public.audit_logs(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, actor_id uuid references auth.users, operation text not null, entity text not null, entity_id uuid not null, before_value jsonb, after_value jsonb, created_at timestamptz not null default now());
create table public.tree_layouts(id uuid primary key default gen_random_uuid(), family_tree_id uuid not null references public.family_trees, user_id uuid not null references auth.users, settings jsonb not null default '{}', unique(family_tree_id,user_id));
create index members_tree_name on public.members(family_tree_id,normalized_name) where deleted_at is null;
create index members_tree_recent on public.members(family_tree_id,updated_at desc);
create index memberships_user on public.family_tree_users(user_id,status);
create index ancestry_child on public.parent_child_relationships(family_tree_id,child_id);
create index ancestry_parent on public.parent_child_relationships(family_tree_id,parent_id);
create index audit_tree_time on public.audit_logs(family_tree_id,created_at desc);

create function public.tree_role(tree uuid) returns text language sql stable security definer set search_path='' as $$
 select role from public.family_tree_users where family_tree_id=tree and user_id=auth.uid() and status='active';
$$;
create function public.can_edit(tree uuid) returns boolean language sql stable set search_path='' as $$
 select coalesce(public.tree_role(tree) in ('owner','admin','editor'),false);
$$;
create function public.member_visible(tree uuid, person uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.members where family_tree_id=tree and id=person and deleted_at is null);
$$;
create function public.create_family(tree_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare tree uuid;
begin
 if auth.uid() is null then raise exception 'Bạn cần đăng nhập.'; end if;
 insert into public.family_trees(name,owner_id) values(trim(tree_name),auth.uid()) returning id into tree;
 insert into public.family_tree_users(family_tree_id,user_id,role) values(tree,auth.uid(),'owner');
 return tree;
end $$;
create function public.prepare_member() returns trigger language plpgsql set search_path='' as $$
begin
 new.normalized_name := lower(extensions.unaccent(replace(replace(new.full_name,'đ','d'),'Đ','D')));
 new.updated_by := auth.uid();
 if tg_op='INSERT' then new.created_by := auth.uid(); end if;
 return new;
end $$;
create trigger prepare_member before insert or update on public.members for each row execute function public.prepare_member();
create function public.touch_record() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at := clock_timestamp(); return new; end $$;

-- A real row update serializes graph writes and forces a retry at stricter isolation levels.
create table public.ancestry_locks(family_tree_id uuid primary key references public.family_trees, revision bigint not null);
create function public.check_ancestry() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.family_tree_id<>old.family_tree_id then raise exception 'Không thể chuyển quan hệ sang gia phả khác.'; end if;
 insert into public.ancestry_locks as locks values(new.family_tree_id,1)
 on conflict(family_tree_id) do update set revision=locks.revision+1;
 if exists(with recursive descendants(id) as (
   select new.child_id union
   select p.child_id from public.parent_child_relationships p join descendants d on p.parent_id=d.id
   where p.family_tree_id=new.family_tree_id and p.id<>new.id
 ) select from descendants where id=new.parent_id) then
   raise exception 'Không thể tạo quan hệ vì sẽ gây vòng lặp tổ tiên.';
 end if;
 return new;
end $$;
create trigger check_ancestry before insert or update on public.parent_child_relationships for each row execute function public.check_ancestry();

-- Access to all union writes is through this atomic function.
create or replace function public.add_union(tree uuid, first_member uuid, second_member uuid, union_status text) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not public.can_edit(tree) then raise exception 'Bạn không có quyền thực hiện thao tác này.'; end if;
 if first_member=second_member then raise exception 'Hãy chọn hai thành viên khác nhau.'; end if;
 insert into public.ancestry_locks as locks values(tree,1) on conflict(family_tree_id) do update set revision=locks.revision+1;
 if (select count(*) from public.members where family_tree_id=tree and id in(first_member,second_member) and deleted_at is null)<>2 then raise exception 'Không tìm thấy thành viên.'; end if;
 if exists(select 1 from public.union_participants a join public.union_participants b using(union_id) join public.family_unions u on u.id=a.union_id where a.member_id=first_member and b.member_id=second_member and u.relationship_status=union_status) then raise exception 'Quan hệ này đã tồn tại.'; end if;
 insert into public.family_unions(family_tree_id,relationship_status) values(tree,union_status) returning id into result;
 insert into public.union_participants(family_tree_id,union_id,member_id) values(tree,result,first_member),(tree,result,second_member);
 return result;
end $$;
create function public.audit_change() returns trigger language plpgsql security definer set search_path='' as $$
declare before_row jsonb; after_row jsonb; record_row jsonb;
begin
 if tg_op<>'INSERT' then before_row := to_jsonb(old); end if;
 if tg_op<>'DELETE' then after_row := to_jsonb(new); end if;
 record_row := coalesce(after_row,before_row);
 insert into public.audit_logs(family_tree_id,actor_id,operation,entity,entity_id,before_value,after_value)
 values((record_row->>'family_tree_id')::uuid,auth.uid(),tg_op,tg_table_name,(record_row->>'id')::uuid,before_row,after_row);
 return null;
end $$;
do $$
declare t text;
begin
 foreach t in array array['profiles','family_trees','family_tree_users','family_branches','members','member_private_details','family_unions','union_participants','parent_child_relationships','member_events','family_events','media','member_media','family_articles','sources','member_sources','invitations','notifications','audit_logs','tree_layouts','ancestry_locks'] loop
   execute format('alter table public.%I enable row level security',t);
 end loop;
 foreach t in array array['profiles','family_trees','family_branches','members','family_unions','parent_child_relationships','member_events','family_events','media','family_articles','sources'] loop
   execute format('create trigger touch before update on public.%I for each row execute function public.touch_record()',t);
 end loop;
 foreach t in array array['members','family_branches','parent_child_relationships','family_unions','family_articles','family_events','media','family_tree_users'] loop
   execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.audit_change()',t);
 end loop;
 foreach t in array array['family_branches','family_events','family_articles'] loop
   execute format('create policy read_records on public.%I for select to authenticated using (public.tree_role(family_tree_id) is not null)',t);
   execute format('create policy insert_records on public.%I for insert to authenticated with check (public.can_edit(family_tree_id))',t);
   execute format('create policy update_records on public.%I for update to authenticated using (public.can_edit(family_tree_id)) with check (public.can_edit(family_tree_id))',t);
   execute format('create policy delete_records on public.%I for delete to authenticated using (public.can_edit(family_tree_id))',t);
 end loop;
end $$;
create policy profile_read on public.profiles for select to authenticated using(id=auth.uid());
create policy profile_insert on public.profiles for insert to authenticated with check(id=auth.uid());
create policy profile_update on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy trees_read on public.family_trees for select to authenticated using(public.tree_role(id) is not null);
create policy trees_update on public.family_trees for update to authenticated using(public.tree_role(id) in ('owner','admin')) with check(public.tree_role(id) in ('owner','admin'));
revoke update on public.family_trees from authenticated,anon;
grant update(name,description,root_member_id,settings) on public.family_trees to authenticated;
create policy membership_read on public.family_tree_users for select to authenticated using(user_id=auth.uid() or public.tree_role(family_tree_id) in ('owner','admin'));
create policy members_read on public.members for select to authenticated using(public.can_edit(family_tree_id) or (public.tree_role(family_tree_id) is not null and deleted_at is null and privacy_level='family'));
create policy members_insert on public.members for insert to authenticated with check(public.can_edit(family_tree_id));
create policy members_update on public.members for update to authenticated using(public.can_edit(family_tree_id)) with check(public.can_edit(family_tree_id));
create policy details_read on public.member_private_details for select to authenticated using(public.tree_role(family_tree_id) in ('owner','admin'));
create policy details_write on public.member_private_details for all to authenticated using(public.tree_role(family_tree_id) in ('owner','admin')) with check(public.tree_role(family_tree_id) in ('owner','admin'));
create policy edges_read on public.parent_child_relationships for select to authenticated using(public.member_visible(family_tree_id,parent_id) and public.member_visible(family_tree_id,child_id));
create policy edges_insert on public.parent_child_relationships for insert to authenticated with check(public.can_edit(family_tree_id) and public.member_visible(family_tree_id,parent_id) and public.member_visible(family_tree_id,child_id));
create policy edges_delete on public.parent_child_relationships for delete to authenticated using(public.can_edit(family_tree_id));
create policy participants_read on public.union_participants for select to authenticated using(public.member_visible(family_tree_id,member_id));
create policy unions_read on public.family_unions for select to authenticated using(public.can_edit(family_tree_id) or exists(select 1 from public.union_participants p where p.union_id=family_unions.id group by p.union_id having count(*)=2));
create policy unions_update on public.family_unions for update to authenticated using(public.can_edit(family_tree_id)) with check(public.can_edit(family_tree_id));
create policy media_read on public.media for select to authenticated using(public.can_edit(family_tree_id) or (public.tree_role(family_tree_id) is not null and deleted_at is null));
create policy media_insert on public.media for insert to authenticated with check(public.can_edit(family_tree_id));
create policy media_update on public.media for update to authenticated using(public.can_edit(family_tree_id)) with check(public.can_edit(family_tree_id));
create policy linked_events_read on public.member_events for select to authenticated using(public.member_visible(family_tree_id,member_id));
create policy linked_events_edit on public.member_events for all to authenticated using(public.can_edit(family_tree_id)) with check(public.can_edit(family_tree_id));
create policy member_media_read on public.member_media for select to authenticated using(public.member_visible(family_tree_id,member_id) and exists(select from public.media m where m.id=media_id and m.deleted_at is null));
create policy member_media_edit on public.member_media for all to authenticated using(public.can_edit(family_tree_id)) with check(public.can_edit(family_tree_id));
create policy sources_edit on public.sources for all to authenticated using(public.can_edit(family_tree_id)) with check(public.can_edit(family_tree_id));
create policy member_sources_edit on public.member_sources for all to authenticated using(public.can_edit(family_tree_id)) with check(public.can_edit(family_tree_id));
create policy audit_read on public.audit_logs for select to authenticated using(public.can_edit(family_tree_id));
create policy user_notifications_read on public.notifications for select to authenticated using(user_id=auth.uid() and public.tree_role(family_tree_id) is not null);
create policy layouts_own on public.tree_layouts for all to authenticated using(user_id=auth.uid() and public.tree_role(family_tree_id) is not null) with check(user_id=auth.uid() and public.tree_role(family_tree_id) is not null);
revoke all on function public.audit_change(), public.check_ancestry(), public.create_family(text), public.add_union(uuid,uuid,uuid,text), public.tree_role(uuid) from public;
grant execute on function public.create_family(text), public.add_union(uuid,uuid,uuid,text), public.tree_role(uuid) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('genealogy','genealogy',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf']);
create function public.storage_tree(path text) returns uuid language sql immutable set search_path='' as $$
 select case when split_part(path,'/',1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then split_part(path,'/',1)::uuid end;
$$;
create policy media_objects_read on storage.objects for select to authenticated using(bucket_id='genealogy' and (public.can_edit(public.storage_tree(name)) or exists(select from public.media m where m.storage_path=objects.name and m.deleted_at is null) or exists(select from public.members p where p.avatar_path=objects.name and p.deleted_at is null)));
create policy media_objects_insert on storage.objects for insert to authenticated with check(bucket_id='genealogy' and public.can_edit(public.storage_tree(name)));
create policy media_objects_cleanup on storage.objects for delete to authenticated using(bucket_id='genealogy' and public.can_edit(public.storage_tree(name)) and not exists(select from public.media m where m.storage_path=objects.name) and not exists(select from public.members p where p.avatar_path=objects.name));
alter publication supabase_realtime add table public.members, public.parent_child_relationships, public.union_participants, public.family_unions;

-- 002_workflows.sql
create extension if not exists pgcrypto with schema extensions;
create function public.make_invite(tree uuid, recipient text, intended_role text) returns text language plpgsql security definer set search_path='' as $$
declare token text := encode(extensions.gen_random_bytes(32),'hex'); caller text := public.tree_role(tree);
begin
 if caller is null or caller not in ('owner','admin') or (intended_role='admin' and caller<>'owner') then raise exception 'Bạn không có quyền mời với vai trò này.'; end if;
 insert into public.invitations(family_tree_id,token_hash,email,role,expires_at)
 values(tree,extensions.digest(token,'sha256'),lower(trim(recipient)),intended_role,now()+interval '7 days');
 return token;
end $$;
create function public.accept_invite(token text) returns uuid language plpgsql security definer set search_path='' as $$
declare invitation public.invitations; user_email text;
begin
 select lower(email) into user_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
 select * into invitation from public.invitations where token_hash=extensions.digest(token,'sha256') and accepted_at is null and expires_at>now() for update;
 if invitation.id is null or user_email is distinct from invitation.email then raise exception 'Lời mời không hợp lệ hoặc đã hết hạn.'; end if;
 insert into public.family_tree_users(family_tree_id,user_id,role) values(invitation.family_tree_id,auth.uid(),invitation.role)
 on conflict(family_tree_id,user_id) do nothing;
 update public.invitations set accepted_at=now() where id=invitation.id;
 return invitation.family_tree_id;
end $$;
create function public.change_role(tree uuid, account uuid, new_role text, new_status text) returns void language plpgsql security definer set search_path='' as $$
declare caller text; current_role text;
begin
 perform 1 from public.family_trees where id=tree for update;
 caller:=public.tree_role(tree);
 select role into current_role from public.family_tree_users where family_tree_id=tree and user_id=account;
 if caller is null or caller not in ('owner','admin') or current_role is null or current_role='owner'
 or new_role not in ('admin','editor','viewer') or (caller='admin' and 'admin' in (new_role,current_role)) then raise exception 'Bạn không có quyền đổi vai trò này.'; end if;
 update public.family_tree_users set role=new_role,status=new_status where family_tree_id=tree and user_id=account;
end $$;
create function public.transfer_tree(tree uuid, account uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.family_trees where id=tree for update;
 if public.tree_role(tree) is distinct from 'owner' or account=auth.uid() or not exists(select from public.family_tree_users where family_tree_id=tree and user_id=account and status='active') then raise exception 'Không thể chuyển quyền sở hữu.'; end if;
 update public.family_tree_users set role='admin' where family_tree_id=tree and user_id=auth.uid();
 update public.family_tree_users set role='owner' where family_tree_id=tree and user_id=account;
 update public.family_trees set owner_id=account where id=tree;
end $$;
create function public.edit_person(tree uuid, person uuid, version timestamptz, record_data jsonb, details jsonb default null, anchor uuid default null, relation text default null, memorial jsonb default null) returns uuid language plpgsql security invoker set search_path='' as $$
declare payload public.members; result uuid; contact public.member_private_details; anniversary public.member_events;
begin
 if not public.can_edit(tree) then raise exception 'Bạn không có quyền thực hiện thao tác này.'; end if;
 payload:=jsonb_populate_record(null::public.members,record_data);
 if person is null then
 insert into public.members(family_tree_id,full_name,nickname,alternate_name,gender,living_status,birth_date,birth_year,birth_date_precision,death_date,death_year,death_date_precision,branch_id,birthplace,hometown,occupation,biography,notes,burial_place,source_note,privacy_level,generation_override,generation_reason,sibling_order,avatar_path)
 values(tree,payload.full_name,payload.nickname,payload.alternate_name,payload.gender,payload.living_status,payload.birth_date,payload.birth_year,payload.birth_date_precision,payload.death_date,payload.death_year,payload.death_date_precision,payload.branch_id,payload.birthplace,payload.hometown,payload.occupation,payload.biography,payload.notes,payload.burial_place,payload.source_note,payload.privacy_level,payload.generation_override,payload.generation_reason,payload.sibling_order,payload.avatar_path)
 returning id into result;
 else
 update public.members set full_name=payload.full_name,nickname=payload.nickname,alternate_name=payload.alternate_name,gender=payload.gender,living_status=payload.living_status,birth_date=payload.birth_date,birth_year=payload.birth_year,birth_date_precision=payload.birth_date_precision,death_date=payload.death_date,death_year=payload.death_year,death_date_precision=payload.death_date_precision,branch_id=payload.branch_id,birthplace=payload.birthplace,hometown=payload.hometown,occupation=payload.occupation,biography=payload.biography,notes=payload.notes,burial_place=payload.burial_place,source_note=payload.source_note,privacy_level=payload.privacy_level,generation_override=payload.generation_override,generation_reason=payload.generation_reason,sibling_order=payload.sibling_order,avatar_path=coalesce(payload.avatar_path,avatar_path)
 where id=person and family_tree_id=tree and deleted_at is null and updated_at=version returning id into result;
 if result is null then raise exception 'Hồ sơ đã thay đổi. Hãy tải lại trang trước khi lưu.'; end if;
 end if;
 if details is not null then
 contact:=jsonb_populate_record(null::public.member_private_details,details);
 insert into public.member_private_details(member_id,family_tree_id,phone,email,current_address,private_notes)
 values(result,tree,contact.phone,contact.email,contact.current_address,contact.private_notes)
 on conflict(member_id) do update set phone=excluded.phone,email=excluded.email,current_address=excluded.current_address,private_notes=excluded.private_notes;
 end if;
 if memorial is not null then
 anniversary:=jsonb_populate_record(null::public.member_events,memorial);
 delete from public.member_events where family_tree_id=tree and member_id=result and kind='memorial';
 if anniversary.lunar_day is not null then
 insert into public.member_events(family_tree_id,member_id,title,kind,lunar_day,lunar_month,lunar_leap,annual)
 values(tree,result,'Giỗ '||payload.full_name,'memorial',anniversary.lunar_day,anniversary.lunar_month,coalesce(anniversary.lunar_leap,false),true);
 end if;
 end if;
 if person is null and anchor is not null then
 case relation
 when 'child' then insert into public.parent_child_relationships(family_tree_id,parent_id,child_id) values(tree,anchor,result);
 when 'parent' then insert into public.parent_child_relationships(family_tree_id,parent_id,child_id) values(tree,result,anchor);
 when 'spouse' then perform public.add_union(tree,anchor,result,'married');
 else raise exception 'Quan hệ không hợp lệ.';
 end case;
 end if;
 return result;
end $$;
revoke all on function public.make_invite(uuid,text,text), public.accept_invite(text), public.change_role(uuid,uuid,text,text), public.transfer_tree(uuid,uuid), public.edit_person(uuid,uuid,timestamptz,jsonb,jsonb,uuid,text,jsonb) from public,anon;
grant execute on function public.make_invite(uuid,text,text), public.accept_invite(text), public.change_role(uuid,uuid,text,text), public.transfer_tree(uuid,uuid), public.edit_person(uuid,uuid,timestamptz,jsonb,jsonb,uuid,text,jsonb) to authenticated;

-- 003_portability.sql
create function public.keep_tree_scope() returns trigger language plpgsql set search_path='' as $$
begin
 if new.family_tree_id<>old.family_tree_id or new.id<>old.id then raise exception 'Không thể thay đổi mã hoặc gia phả của bản ghi.'; end if;
 return new;
end $$;
do $$
declare t text;
begin
 foreach t in array array['members','family_branches','family_unions','parent_child_relationships','member_events','family_events','media','member_media','family_articles','sources','member_sources','tree_layouts'] loop
  execute format('create trigger keep_tree before update on public.%I for each row execute function public.keep_tree_scope()',t);
 end loop;
end $$;

alter publication supabase_realtime add table public.family_events;

create function public.import_core(tree uuid, payload jsonb) returns integer language plpgsql security invoker set search_path='' as $$
declare item jsonb; person public.members; relation public.parent_child_relationships; old_key text; mapping jsonb:='{}'; new_id uuid; a uuid; b uuid; inserted integer:=0;
begin
 if public.tree_role(tree) not in ('owner','admin','editor') or not public.can_edit(tree) then raise exception 'Bạn không có quyền nhập dữ liệu.'; end if;
 if jsonb_typeof(payload->'members') is distinct from 'array' or jsonb_array_length(payload->'members')>2000
 or jsonb_typeof(payload->'edges') is distinct from 'array' or jsonb_array_length(payload->'edges')>4000
 or jsonb_typeof(payload->'unions') is distinct from 'array' or jsonb_array_length(payload->'unions')>2000 then raise exception 'Tệp nhập vượt quá giới hạn.'; end if;
 for item in select value from jsonb_array_elements(payload->'members') loop
  old_key:=item->>'key';
  if old_key is null or (mapping ? old_key) then raise exception 'Mã hồ sơ trong tệp bị trùng hoặc bị thiếu.'; end if;
  if item->>'existing' is not null then
   select id into new_id from public.members where family_tree_id=tree and id=(item->>'existing')::uuid and deleted_at is null;
   if new_id is null then raise exception 'Không tìm thấy thành viên được ghép.'; end if;
  else
   person:=jsonb_populate_record(null::public.members,item);
   new_id:=public.edit_person(tree,null,null,
    jsonb_build_object('full_name',person.full_name,'gender',coalesce(person.gender,'unknown'),'living_status',coalesce(person.living_status,'unknown'),'privacy_level',coalesce(person.privacy_level,'family'),
    'birth_date',person.birth_date,'death_date',person.death_date,'birth_year',person.birth_year,'death_year',person.death_year,'birth_date_precision',coalesce(person.birth_date_precision,'unknown'),'death_date_precision',coalesce(person.death_date_precision,'unknown'),
    'nickname',person.nickname,'alternate_name',person.alternate_name,'birthplace',person.birthplace,'hometown',person.hometown,'occupation',person.occupation,'biography',person.biography,'notes',person.notes,'burial_place',person.burial_place,'source_note',person.source_note,
    'generation_override',person.generation_override,'generation_reason',person.generation_reason,'sibling_order',person.sibling_order),null,null,null,null);
   inserted:=inserted+1;
  end if;
  mapping:=mapping||jsonb_build_object(old_key,new_id);
 end loop;
 for item in select value from jsonb_array_elements(payload->'unions') loop
  a:=(mapping->>(item->>'a'))::uuid;
  b:=(mapping->>(item->>'b'))::uuid;
  if a is null or b is null then raise exception 'Không tìm thấy thành viên được liên kết.'; end if;
  old_key:='union:'||(item->>'key');
  if old_key is null or (mapping ? old_key) then raise exception 'Mã gia đình trong tệp bị trùng hoặc bị thiếu.'; end if;
  new_id:=public.add_union(tree,a,b,coalesce(item->>'status','married'));
  mapping:=mapping||jsonb_build_object(old_key,new_id);
 end loop;
 for item in select value from jsonb_array_elements(payload->'edges') loop
  relation:=jsonb_populate_record(null::public.parent_child_relationships,item);
  a:=(mapping->>(item->>'parent'))::uuid;
  b:=(mapping->>(item->>'child'))::uuid;
  new_id:=(mapping->>('union:'||(item->>'union')))::uuid;
  if a is null or b is null or ((item->>'union') is not null and new_id is null) then raise exception 'Không tìm thấy thành viên được liên kết.'; end if;
  insert into public.parent_child_relationships(family_tree_id,parent_id,child_id,union_id,relationship_type)
  values(tree,a,b,new_id,coalesce(relation.relationship_type,'biological'));
 end loop;
 return inserted;
end $$;
revoke all on function public.import_core(uuid,jsonb) from public,anon;
grant execute on function public.import_core(uuid,jsonb) to authenticated;

-- Insert profiles for new accounts without requiring client write access.
create function public.account_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,full_name) values(new.id,left(coalesce(new.raw_user_meta_data->>'full_name',''),150)) on conflict(id) do nothing;
 return new;
end $$;
create trigger account_profile after insert on auth.users for each row execute function public.account_profile();
revoke all on function public.account_profile() from public,anon,authenticated;

-- 004_media_and_revisions.sql
create function public.register_media(tree uuid, metadata jsonb, person uuid default null) returns uuid
language plpgsql security invoker set search_path='' as $$
declare entry public.media; result uuid;
begin
 if not public.can_edit(tree) then raise exception 'Bạn không có quyền quản lý tệp.'; end if;
 entry:=jsonb_populate_record(null::public.media,metadata);
 if not exists(select from storage.objects where bucket_id='genealogy' and name=entry.storage_path) then raise exception 'Không tìm thấy tệp đã tải lên.'; end if;
 if person is not null and not public.member_visible(tree,person) then raise exception 'Không tìm thấy thành viên.'; end if;
 insert into public.media(family_tree_id,storage_path,name,mime_type,description,taken_on,album,attribution)
 values(tree,entry.storage_path,entry.name,entry.mime_type,entry.description,entry.taken_on,entry.album,entry.attribution)
 returning id into result;
 if person is not null then insert into public.member_media(family_tree_id,member_id,media_id) values(tree,person,result); end if;
 return result;
end $$;

create function public.restore_member_revision(tree uuid, revision uuid) returns uuid language plpgsql security invoker set search_path='' as $$
declare log public.audit_logs; person public.members; payload jsonb;
begin
 if not public.can_edit(tree) then raise exception 'Bạn không có quyền khôi phục hồ sơ.'; end if;
 select * into log from public.audit_logs where family_tree_id=tree and id=revision and entity='members' and operation='UPDATE';
 if log.id is null then raise exception 'Không tìm thấy phiên bản có thể khôi phục.'; end if;
 select * into person from public.members where family_tree_id=tree and id=log.entity_id and deleted_at is null;
 if person.id is null or person.updated_at is distinct from (log.after_value->>'updated_at')::timestamptz then raise exception 'Hồ sơ đã thay đổi sau bản chỉnh sửa này.'; end if;
 if log.before_value->>'deleted_at' is not null or log.after_value->>'deleted_at' is not null then raise exception 'Hãy dùng thùng rác để khôi phục hồ sơ đã xóa.'; end if;
 payload:=log.before_value - 'avatar_path';
 return public.edit_person(tree,person.id,person.updated_at,payload,null,null,null,null);
end $$;
revoke all on function public.register_media(uuid,jsonb,uuid), public.restore_member_revision(uuid,uuid) from public,anon;
grant execute on function public.register_media(uuid,jsonb,uuid), public.restore_member_revision(uuid,uuid) to authenticated;

-- Clients receive a tree-scoped invalidation signal instead of raw genealogy rows.
create table public.tree_changes(
 id uuid primary key default gen_random_uuid(),
 family_tree_id uuid not null references public.family_trees,
 created_at timestamptz not null default now()
);
alter table public.tree_changes enable row level security;
create policy tree_changes_read on public.tree_changes for select to authenticated using(public.tree_role(family_tree_id) is not null);
grant select on public.tree_changes to authenticated;
create index tree_changes_time on public.tree_changes(created_at);
create function public.signal_tree_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
  insert into public.tree_changes(family_tree_id) values(old.family_tree_id);
 else
  insert into public.tree_changes(family_tree_id) values(new.family_tree_id);
 end if;
 return null;
end $$;
revoke all on function public.signal_tree_change() from public,anon,authenticated;
do $$
declare t text;
begin
 foreach t in array array['members','family_branches','family_events','member_events','family_articles','family_unions','union_participants','parent_child_relationships','media','member_media','family_tree_users'] loop
  execute format('create trigger signal_tree after insert or update or delete on public.%I for each row execute function public.signal_tree_change()',t);
 end loop;
end $$;
alter publication supabase_realtime drop table public.members,public.parent_child_relationships,public.union_participants,public.family_unions,public.family_events;
alter publication supabase_realtime add table public.tree_changes;

-- RLS requires both an explicit grant and a matching policy.
grant select,insert,update on public.profiles to authenticated;
grant select on public.family_trees,public.family_tree_users,public.union_participants,public.audit_logs,public.notifications to authenticated;
grant select,insert,update on public.members,public.media to authenticated;
grant select,insert,delete on public.parent_child_relationships to authenticated;
grant select,update on public.family_unions to authenticated;
revoke update on public.family_unions from anon,authenticated;
grant update(relationship_status,start_date,end_date,notes) on public.family_unions to authenticated;
grant select,insert,update,delete on public.family_branches,public.member_private_details,public.member_events,public.family_events,public.member_media,public.family_articles,public.sources,public.member_sources,public.tree_layouts to authenticated;

-- 005_lunar_profiles.sql
alter table public.member_events add constraint member_event_lunar_parts check (
 (lunar_day is null and lunar_month is null and lunar_year is null and not coalesce(lunar_leap,false))
 or (lunar_day is not null and lunar_month is not null and (lunar_year is null or lunar_year between 1 and 9999))
);
create function public.edit_person_with_lunar(tree uuid,person uuid,version timestamptz,record_data jsonb,details jsonb,anchor uuid,relation text,memorial jsonb,lunar_dates jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare saved uuid; entry jsonb; kind_value text; lunar public.member_events;
begin
 saved:=public.edit_person(tree,person,version,record_data,details,anchor,relation,memorial);
 delete from public.member_events where family_tree_id=tree and member_id=saved and kind in ('birth','death') and lunar_day is not null and event_date is null;
 for entry in select value from jsonb_array_elements(lunar_dates) loop
  kind_value:=entry->>'kind';
  if kind_value not in ('birth','death') then raise exception 'Loại ngày âm lịch không hợp lệ.'; end if;
  lunar:=jsonb_populate_record(null::public.member_events,entry);
  insert into public.member_events(family_tree_id,member_id,title,kind,lunar_day,lunar_month,lunar_year,lunar_leap,annual,date_precision)
  values(tree,saved,case kind_value when 'birth' then 'Ngày sinh âm lịch' else 'Ngày mất âm lịch' end,kind_value,lunar.lunar_day,lunar.lunar_month,lunar.lunar_year,coalesce(lunar.lunar_leap,false),false,case when lunar.lunar_year is null then 'unknown' else 'exact' end);
 end loop;
 return saved;
end $$;
revoke all on function public.edit_person_with_lunar(uuid,uuid,timestamptz,jsonb,jsonb,uuid,text,jsonb,jsonb) from public,anon;
grant execute on function public.edit_person_with_lunar(uuid,uuid,timestamptz,jsonb,jsonb,uuid,text,jsonb,jsonb) to authenticated;

create or replace function public.prepare_member() returns trigger language plpgsql set search_path='' as $$
begin
 new.normalized_name := lower(extensions.unaccent(replace(replace(regexp_replace(trim(new.full_name),'[[:space:]]+',' ','g'),'đ','d'),'Đ','D')));
 new.updated_by := auth.uid();
 if tg_op='INSERT' then new.created_by := auth.uid(); end if;
 return new;
end $$;

-- 006_tree_archive.sql
create function public.export_tree_archive(tree uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb; entries jsonb; table_name text;
begin
 if public.tree_role(tree) is distinct from 'owner' then raise exception 'Bạn không có quyền xuất bản lưu trữ đầy đủ.'; end if;
 select jsonb_build_object('format','coi-nguon-archive','version',1,'exported_at',now(),'tree',to_jsonb(t))
 into result from public.family_trees t where t.id=tree;
 foreach table_name in array array['family_tree_users','family_branches','members','member_private_details','family_unions','union_participants','parent_child_relationships','member_events','family_events','media','member_media','family_articles','sources','member_sources','audit_logs'] loop
  execute format('select coalesce(jsonb_agg(to_jsonb(t)),''[]''::jsonb) from public.%I t where family_tree_id=$1',table_name) into entries using tree;
  result:=result||jsonb_build_object(table_name,entries);
 end loop;
 return result;
end $$;
revoke all on function public.export_tree_archive(uuid) from public,anon;
grant execute on function public.export_tree_archive(uuid) to authenticated;

create function public.check_union_status() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.relationship_status=old.relationship_status then return new; end if;
 insert into public.ancestry_locks as locks values(new.family_tree_id,1)
 on conflict(family_tree_id) do update set revision=locks.revision+1;
 if exists(
  select from public.family_unions u
  where u.family_tree_id=new.family_tree_id and u.id<>new.id and u.relationship_status=new.relationship_status
   and (select count(*) from public.union_participants a join public.union_participants b on a.member_id=b.member_id where a.union_id=new.id and b.union_id=u.id)=2
 ) then raise exception 'Quan hệ này đã tồn tại.'; end if;
 return new;
end $$;
revoke all on function public.check_union_status() from public,anon,authenticated;
create trigger check_union_status before update of relationship_status on public.family_unions for each row execute function public.check_union_status();

-- 007_share_links.sql
-- Reusable share links let relatives join a tree without a per-email invitation.
create table public.share_links(
 id uuid primary key default gen_random_uuid(),
 family_tree_id uuid not null references public.family_trees,
 token_hash bytea unique not null,
 role text not null check(role in ('viewer','editor')),
 created_by uuid references auth.users,
 expires_at timestamptz,
 revoked_at timestamptz,
 use_count int not null default 0,
 created_at timestamptz not null default now()
);
create index share_links_tree on public.share_links(family_tree_id) where revoked_at is null;
create index invitations_email on public.invitations(email) where accepted_at is null;
alter table public.share_links enable row level security;
create policy share_links_read on public.share_links for select to authenticated using(public.tree_role(family_tree_id) in ('owner','admin'));
create policy invitations_read on public.invitations for select to authenticated using(public.tree_role(family_tree_id) in ('owner','admin'));
revoke all on public.share_links, public.invitations from anon, authenticated;
grant select(id,family_tree_id,role,expires_at,revoked_at,use_count,created_at) on public.share_links to authenticated;
grant select(id,family_tree_id,email,role,expires_at,accepted_at,created_at) on public.invitations to authenticated;

create function public.make_share_link(tree uuid, intended_role text, valid_days int default null) returns text language plpgsql security definer set search_path='' as $$
declare token text := encode(extensions.gen_random_bytes(32),'hex');
begin
 if public.tree_role(tree) is null or public.tree_role(tree) not in ('owner','admin') then raise exception 'Bạn không có quyền tạo liên kết chia sẻ.'; end if;
 if intended_role is null or intended_role not in ('viewer','editor') then raise exception 'Liên kết chia sẻ chỉ cấp quyền xem hoặc biên tập.'; end if;
 if valid_days is not null and (valid_days < 1 or valid_days > 365) then raise exception 'Liên kết chia sẻ chỉ có hiệu lực từ 1 đến 365 ngày.'; end if;
 insert into public.share_links(family_tree_id,token_hash,role,created_by,expires_at)
 values(tree,extensions.digest(token,'sha256'),intended_role,auth.uid(),case when valid_days is null then null else now()+make_interval(days=>valid_days) end);
 return token;
end $$;

create function public.revoke_share_link(tree uuid, link uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.tree_role(tree) is null or public.tree_role(tree) not in ('owner','admin') then raise exception 'Bạn không có quyền thu hồi liên kết chia sẻ.'; end if;
 update public.share_links set revoked_at=now() where id=link and family_tree_id=tree and revoked_at is null;
end $$;

create function public.revoke_invite(tree uuid, invitation uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.tree_role(tree) is null or public.tree_role(tree) not in ('owner','admin') then raise exception 'Bạn không có quyền thu hồi lời mời.'; end if;
 delete from public.invitations where id=invitation and family_tree_id=tree and accepted_at is null;
end $$;

-- Shown on the join page before sign-in. Holding the 256-bit token is the credential.
create function public.invite_preview(token text) returns table(tree_name text, role text, email text) language plpgsql stable security definer set search_path='' as $$
declare hashed bytea := extensions.digest(coalesce(token,''),'sha256');
begin
 return query select f.name, i.role, i.email from public.invitations i join public.family_trees f on f.id=i.family_tree_id
  where i.token_hash=hashed and i.accepted_at is null and i.expires_at>now();
 if found then return; end if;
 return query select f.name, s.role, null::text from public.share_links s join public.family_trees f on f.id=s.family_tree_id
  where s.token_hash=hashed and s.revoked_at is null and (s.expires_at is null or s.expires_at>now());
end $$;

create or replace function public.accept_invite(token text) returns uuid language plpgsql security definer set search_path='' as $$
declare invitation public.invitations; link public.share_links; user_email text; hashed bytea := extensions.digest(coalesce(token,''),'sha256'); tree uuid; granted text;
begin
 select lower(email) into user_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if user_email is null then raise exception 'Lời mời cần tài khoản đã xác nhận email.'; end if;
 select * into invitation from public.invitations where token_hash=hashed and accepted_at is null and expires_at>now() for update;
 if invitation.id is not null then
  if user_email is distinct from invitation.email then raise exception 'Lời mời không dành cho email này. Hãy đăng nhập bằng %.', invitation.email; end if;
  tree := invitation.family_tree_id; granted := invitation.role;
 else
  select * into link from public.share_links where token_hash=hashed and revoked_at is null and (expires_at is null or expires_at>now()) for update;
  if link.id is null then raise exception 'Lời mời không hợp lệ hoặc đã hết hạn.'; end if;
  tree := link.family_tree_id; granted := link.role;
 end if;
 if exists(select from public.family_tree_users where family_tree_id=tree and user_id=auth.uid() and status='suspended') then
  raise exception 'Bạn không có quyền truy cập gia phả này. Hãy liên hệ người quản lý gia phả.';
 end if;
 insert into public.family_tree_users(family_tree_id,user_id,role) values(tree,auth.uid(),granted) on conflict(family_tree_id,user_id) do nothing;
 if invitation.id is not null then
  update public.invitations set accepted_at=now() where id=invitation.id;
 elsif found then
  update public.share_links set use_count=use_count+1 where id=link.id;
 end if;
 return tree;
end $$;

-- Accept every pending email invitation for the signed-in, confirmed address.
create function public.claim_invites() returns uuid language plpgsql security definer set search_path='' as $$
declare user_email text; invitation public.invitations; first_tree uuid;
begin
 select lower(email) into user_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if user_email is null then return null; end if;
 for invitation in select * from public.invitations where email=user_email and accepted_at is null and expires_at>now() order by created_at for update loop
  if not exists(select from public.family_tree_users where family_tree_id=invitation.family_tree_id and user_id=auth.uid() and status='suspended') then
   insert into public.family_tree_users(family_tree_id,user_id,role) values(invitation.family_tree_id,auth.uid(),invitation.role) on conflict(family_tree_id,user_id) do nothing;
   update public.invitations set accepted_at=now() where id=invitation.id;
   first_tree := coalesce(first_tree, invitation.family_tree_id);
  end if;
 end loop;
 return first_tree;
end $$;

-- Names and emails of the accounts in a tree, for its owner and admins.
create function public.tree_accounts(tree uuid) returns table(user_id uuid, full_name text, email text, role text, status text, joined_at timestamptz) language plpgsql stable security definer set search_path='' as $$
begin
 if public.tree_role(tree) is null or public.tree_role(tree) not in ('owner','admin') then raise exception 'Bạn không có quyền xem danh sách người dùng.'; end if;
 return query select m.user_id, p.full_name, a.email::text, m.role, m.status, m.created_at
  from public.family_tree_users m left join public.profiles p on p.id=m.user_id left join auth.users a on a.id=m.user_id
  where m.family_tree_id=tree order by m.created_at;
end $$;

revoke all on function public.make_share_link(uuid,text,int), public.revoke_share_link(uuid,uuid), public.revoke_invite(uuid,uuid), public.invite_preview(text), public.claim_invites(), public.tree_accounts(uuid) from public,anon;
grant execute on function public.make_share_link(uuid,text,int), public.revoke_share_link(uuid,uuid), public.revoke_invite(uuid,uuid), public.invite_preview(text), public.claim_invites(), public.tree_accounts(uuid) to authenticated;
grant execute on function public.invite_preview(text) to anon;

-- 008_open_signup.sql
-- Sign-up no longer requires email confirmation, so an address on an account
-- does not prove ownership. Email invitations are accepted only with their token.
drop function if exists public.claim_invites();

-- 009_saint_name.sql
-- Saint (baptismal) name of each member.
alter table public.members add column if not exists saint_name text;

-- Same as before, plus saint_name. A caller that does not send the key, such as
-- an older version of the app, leaves the stored saint name unchanged.
create or replace function public.edit_person(tree uuid, person uuid, version timestamptz, record_data jsonb, details jsonb default null, anchor uuid default null, relation text default null, memorial jsonb default null) returns uuid language plpgsql security invoker set search_path='' as $$
declare payload public.members; result uuid; contact public.member_private_details; anniversary public.member_events;
begin
 if not public.can_edit(tree) then raise exception 'Bạn không có quyền thực hiện thao tác này.'; end if;
 payload:=jsonb_populate_record(null::public.members,record_data);
 if person is null then
 insert into public.members(family_tree_id,full_name,saint_name,nickname,alternate_name,gender,living_status,birth_date,birth_year,birth_date_precision,death_date,death_year,death_date_precision,branch_id,birthplace,hometown,occupation,biography,notes,burial_place,source_note,privacy_level,generation_override,generation_reason,sibling_order,avatar_path)
 values(tree,payload.full_name,payload.saint_name,payload.nickname,payload.alternate_name,payload.gender,payload.living_status,payload.birth_date,payload.birth_year,payload.birth_date_precision,payload.death_date,payload.death_year,payload.death_date_precision,payload.branch_id,payload.birthplace,payload.hometown,payload.occupation,payload.biography,payload.notes,payload.burial_place,payload.source_note,payload.privacy_level,payload.generation_override,payload.generation_reason,payload.sibling_order,payload.avatar_path)
 returning id into result;
 else
 update public.members set full_name=payload.full_name,saint_name=case when record_data ? 'saint_name' then payload.saint_name else saint_name end,nickname=payload.nickname,alternate_name=payload.alternate_name,gender=payload.gender,living_status=payload.living_status,birth_date=payload.birth_date,birth_year=payload.birth_year,birth_date_precision=payload.birth_date_precision,death_date=payload.death_date,death_year=payload.death_year,death_date_precision=payload.death_date_precision,branch_id=payload.branch_id,birthplace=payload.birthplace,hometown=payload.hometown,occupation=payload.occupation,biography=payload.biography,notes=payload.notes,burial_place=payload.burial_place,source_note=payload.source_note,privacy_level=payload.privacy_level,generation_override=payload.generation_override,generation_reason=payload.generation_reason,sibling_order=payload.sibling_order,avatar_path=coalesce(payload.avatar_path,avatar_path)
 where id=person and family_tree_id=tree and deleted_at is null and updated_at=version returning id into result;
 if result is null then raise exception 'Hồ sơ đã thay đổi. Hãy tải lại trang trước khi lưu.'; end if;
 end if;
 if details is not null then
 contact:=jsonb_populate_record(null::public.member_private_details,details);
 insert into public.member_private_details(member_id,family_tree_id,phone,email,current_address,private_notes)
 values(result,tree,contact.phone,contact.email,contact.current_address,contact.private_notes)
 on conflict(member_id) do update set phone=excluded.phone,email=excluded.email,current_address=excluded.current_address,private_notes=excluded.private_notes;
 end if;
 if memorial is not null then
 anniversary:=jsonb_populate_record(null::public.member_events,memorial);
 delete from public.member_events where family_tree_id=tree and member_id=result and kind='memorial';
 if anniversary.lunar_day is not null then
 insert into public.member_events(family_tree_id,member_id,title,kind,lunar_day,lunar_month,lunar_leap,annual)
 values(tree,result,'Giỗ '||payload.full_name,'memorial',anniversary.lunar_day,anniversary.lunar_month,coalesce(anniversary.lunar_leap,false),true);
 end if;
 end if;
 if person is null and anchor is not null then
 case relation
 when 'child' then insert into public.parent_child_relationships(family_tree_id,parent_id,child_id) values(tree,anchor,result);
 when 'parent' then insert into public.parent_child_relationships(family_tree_id,parent_id,child_id) values(tree,result,anchor);
 when 'spouse' then perform public.add_union(tree,anchor,result,'married');
 else raise exception 'Quan hệ không hợp lệ.';
 end case;
 end if;
 return result;
end $$;

create or replace function public.import_core(tree uuid, payload jsonb) returns integer language plpgsql security invoker set search_path='' as $$
declare item jsonb; person public.members; relation public.parent_child_relationships; old_key text; mapping jsonb:='{}'; new_id uuid; a uuid; b uuid; inserted integer:=0;
begin
 if public.tree_role(tree) not in ('owner','admin','editor') or not public.can_edit(tree) then raise exception 'Bạn không có quyền nhập dữ liệu.'; end if;
 if jsonb_typeof(payload->'members') is distinct from 'array' or jsonb_array_length(payload->'members')>2000
 or jsonb_typeof(payload->'edges') is distinct from 'array' or jsonb_array_length(payload->'edges')>4000
 or jsonb_typeof(payload->'unions') is distinct from 'array' or jsonb_array_length(payload->'unions')>2000 then raise exception 'Tệp nhập vượt quá giới hạn.'; end if;
 for item in select value from jsonb_array_elements(payload->'members') loop
  old_key:=item->>'key';
  if old_key is null or (mapping ? old_key) then raise exception 'Mã hồ sơ trong tệp bị trùng hoặc bị thiếu.'; end if;
  if item->>'existing' is not null then
   select id into new_id from public.members where family_tree_id=tree and id=(item->>'existing')::uuid and deleted_at is null;
   if new_id is null then raise exception 'Không tìm thấy thành viên được ghép.'; end if;
  else
   person:=jsonb_populate_record(null::public.members,item);
   new_id:=public.edit_person(tree,null,null,
    jsonb_build_object('full_name',person.full_name,'gender',coalesce(person.gender,'unknown'),'living_status',coalesce(person.living_status,'unknown'),'privacy_level',coalesce(person.privacy_level,'family'),
    'birth_date',person.birth_date,'death_date',person.death_date,'birth_year',person.birth_year,'death_year',person.death_year,'birth_date_precision',coalesce(person.birth_date_precision,'unknown'),'death_date_precision',coalesce(person.death_date_precision,'unknown'),
    'saint_name',person.saint_name,'nickname',person.nickname,'alternate_name',person.alternate_name,'birthplace',person.birthplace,'hometown',person.hometown,'occupation',person.occupation,'biography',person.biography,'notes',person.notes,'burial_place',person.burial_place,'source_note',person.source_note,
    'generation_override',person.generation_override,'generation_reason',person.generation_reason,'sibling_order',person.sibling_order),null,null,null,null);
   inserted:=inserted+1;
  end if;
  mapping:=mapping||jsonb_build_object(old_key,new_id);
 end loop;
 for item in select value from jsonb_array_elements(payload->'unions') loop
  a:=(mapping->>(item->>'a'))::uuid;
  b:=(mapping->>(item->>'b'))::uuid;
  if a is null or b is null then raise exception 'Không tìm thấy thành viên được liên kết.'; end if;
  old_key:='union:'||(item->>'key');
  if old_key is null or (mapping ? old_key) then raise exception 'Mã gia đình trong tệp bị trùng hoặc bị thiếu.'; end if;
  new_id:=public.add_union(tree,a,b,coalesce(item->>'status','married'));
  mapping:=mapping||jsonb_build_object(old_key,new_id);
 end loop;
 for item in select value from jsonb_array_elements(payload->'edges') loop
  relation:=jsonb_populate_record(null::public.parent_child_relationships,item);
  a:=(mapping->>(item->>'parent'))::uuid;
  b:=(mapping->>(item->>'child'))::uuid;
  new_id:=(mapping->>('union:'||(item->>'union')))::uuid;
  if a is null or b is null or ((item->>'union') is not null and new_id is null) then raise exception 'Không tìm thấy thành viên được liên kết.'; end if;
  insert into public.parent_child_relationships(family_tree_id,parent_id,child_id,union_id,relationship_type)
  values(tree,a,b,new_id,coalesce(relation.relationship_type,'biological'));
 end loop;
 return inserted;
end $$;

COMMIT;

SELECT to_regclass('public.family_trees') AS family_trees,
       to_regclass('public.members') AS members;
