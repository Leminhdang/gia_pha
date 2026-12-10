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
