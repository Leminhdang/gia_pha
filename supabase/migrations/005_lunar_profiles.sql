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
