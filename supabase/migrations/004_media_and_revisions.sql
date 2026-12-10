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
