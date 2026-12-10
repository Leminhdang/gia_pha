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
