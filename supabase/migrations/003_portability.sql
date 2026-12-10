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
