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
