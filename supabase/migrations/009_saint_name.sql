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
