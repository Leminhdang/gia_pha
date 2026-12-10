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
