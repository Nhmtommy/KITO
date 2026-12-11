-- Close auth lifecycle gaps and make invitation/member changes atomic.
-- This migration preserves existing memberships, invitations, and tenant data.

alter table public.business_invites
  add column if not exists revoked_at timestamptz;

-- Preserve the newest unresolved invitation for each company/email pair and
-- explicitly revoke older duplicates before enforcing uniqueness.
with ranked as (
  select id,
    row_number() over (
      partition by business_id, lower(trim(invited_email))
      order by created_at desc, id desc
    ) as invite_rank
  from public.business_invites
  where accepted_at is null and revoked_at is null and invited_email is not null
)
update public.business_invites i
set revoked_at = now()
from ranked r
where i.id = r.id and r.invite_rank > 1;

create unique index if not exists business_invites_one_unresolved_email
  on public.business_invites (business_id, lower(trim(invited_email)))
  where accepted_at is null and revoked_at is null and invited_email is not null;

-- A regular account belongs to exactly one company. Report existing conflicts
-- and stop rather than removing or reassigning anyone's memberships.
do $$
declare
  v_conflicts text;
begin
  select string_agg(format('%s (%s companies)', user_id, membership_count), ', ' order by user_id)
  into v_conflicts
  from (
    select user_id, count(*) as membership_count
    from public.business_members
    group by user_id
    having count(*) > 1
  ) conflicts;

  if v_conflicts is not null then
    raise exception 'Resolve duplicate company memberships before applying the one-company account rule: %', v_conflicts;
  end if;
end;
$$;

create unique index if not exists business_members_one_company_per_user
  on public.business_members (user_id);

-- Invitation data is read through its existing RLS policy and mutated only by
-- the validated transactional RPCs below. This prevents arbitrary expiry,
-- role, token, or hard-delete changes through direct PostgREST calls.
drop policy if exists business_invites_insert on public.business_invites;
drop policy if exists business_invites_delete on public.business_invites;
revoke insert, update, delete on public.business_invites from anon, authenticated;
grant select on public.business_invites to authenticated;

create or replace function public.create_business_for_current_user(
  p_name text, p_tin text, p_address text, p_phone text, p_email text,
  p_default_currency public.currency_enum, p_vat_enabled boolean,
  p_momo_mtn text default null, p_momo_airtel text default null,
  p_bank_name text default null, p_bank_branch text default null,
  p_bank_account text default null, p_swift_code text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business_id uuid;
  v_office_id uuid;
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to create a company';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('kito-account-company:' || auth.uid()::text, 0));
  if exists (select 1 from public.business_members where user_id = auth.uid()) then
    raise exception 'This account already belongs to a company';
  end if;

  select lower(email) into v_email
  from auth.users
  where id = auth.uid() and email_confirmed_at is not null;
  if v_email is null then
    raise exception 'Verify your email before creating a company';
  end if;
  if nullif(trim(p_name), '') is null
    or nullif(trim(p_address), '') is null
    or nullif(trim(p_phone), '') is null then
    raise exception 'Company name, address, and phone are required';
  end if;

  insert into businesses(user_id, name, tin, address, phone, email, default_currency, default_vat_enabled)
  values(auth.uid(), trim(p_name), nullif(trim(p_tin), ''), trim(p_address), trim(p_phone),
    nullif(trim(p_email), ''), coalesce(p_default_currency, 'UGX'), coalesce(p_vat_enabled, true))
  returning id into v_business_id;

  insert into business_payment_settings(business_id, momo_mtn_code, momo_airtel_code, bank_name, bank_branch, bank_account, swift_code)
  values(v_business_id, nullif(trim(p_momo_mtn), ''), nullif(trim(p_momo_airtel), ''),
    nullif(trim(p_bank_name), ''), nullif(trim(p_bank_branch), ''), nullif(trim(p_bank_account), ''), nullif(trim(p_swift_code), ''));
  insert into business_offices(business_id, name)
  values(v_business_id, 'Main office') returning id into v_office_id;
  insert into business_member_offices(business_id, office_id, user_id)
  values(v_business_id, v_office_id, auth.uid());
  insert into security_audit_log(actor_id, business_id, action)
  values(auth.uid(), v_business_id, 'company_created');
  return v_business_id;
end;
$$;

create or replace function public.create_business_invitation(
  p_business_id uuid,
  p_invited_email text,
  p_role text,
  p_office_id uuid,
  p_token_hash text
)
returns table(invitation_id uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(p_invited_email));
  v_invitation_id uuid;
  v_expires_at timestamptz := now() + interval '7 days';
begin
  if auth.uid() is null or not is_business_manager(p_business_id) then
    raise exception 'Company manager access required';
  end if;
  if not exists (
    select 1 from auth.users
    where id = auth.uid() and email_confirmed_at is not null
  ) then
    raise exception 'Verify your email before inviting team members';
  end if;
  if v_email is null or v_email = '' or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address';
  end if;
  if p_role is null or p_role not in ('worker', 'manager') then
    raise exception 'Choose a valid team role';
  end if;
  if p_role = 'manager' and not is_business_owner(p_business_id) then
    raise exception 'Only the company owner can invite managers';
  end if;
  if p_token_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid invitation token';
  end if;
  if not exists (
    select 1 from business_offices
    where id = p_office_id and business_id = p_business_id
  ) then
    raise exception 'Office not found';
  end if;

  -- Serialize invitations for this email across companies so the account
  -- cannot receive competing active invitations while membership is created.
  perform pg_advisory_xact_lock(hashtextextended('kito-invite-email:' || v_email, 0));

  if exists (
    select 1
    from business_members m
    left join auth.users u on u.id = m.user_id
    where lower(m.email) = v_email or lower(u.email) = v_email
  ) then
    raise exception 'This email already belongs to a company';
  end if;
  if exists (
    select 1 from business_invites i
    where lower(trim(i.invited_email)) = v_email
      and i.business_id <> p_business_id
      and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
  ) then
    raise exception 'This email already has a pending invitation to another company';
  end if;

  update business_invites
  set revoked_at = now()
  where business_id = p_business_id
    and lower(trim(invited_email)) = v_email
    and accepted_at is null and revoked_at is null;

  -- Acceptance may have committed while the invitation email was being locked.
  if exists (
    select 1
    from business_members m
    left join auth.users u on u.id = m.user_id
    where lower(m.email) = v_email or lower(u.email) = v_email
  ) then
    raise exception 'This email already belongs to a company';
  end if;

  insert into business_invites(
    business_id, created_by, invited_email, token_hash, role, office_id, expires_at
  ) values (
    p_business_id, auth.uid(), v_email, p_token_hash, p_role, p_office_id, v_expires_at
  ) returning id into v_invitation_id;

  return query select v_invitation_id, v_expires_at;
end;
$$;

create or replace function public.accept_business_invite(p_token_hash text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  i business_invites%rowtype;
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'Sign in before accepting this invitation';
  end if;
  select lower(email) into v_email
  from auth.users
  where id = auth.uid() and email_confirmed_at is not null;
  if v_email is null then
    raise exception 'Verify your email before accepting this invitation';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('kito-account-company:' || auth.uid()::text, 0));

  select * into i
  from business_invites
  where token_hash = p_token_hash
    and accepted_at is null and revoked_at is null and expires_at > now()
  for update;
  if not found or lower(i.invited_email) <> v_email then
    raise exception 'Invitation is invalid, expired, revoked, or belongs to another email';
  end if;
  if not exists (
    select 1 from businesses
    where id = i.business_id and suspended_at is null
  ) then
    raise exception 'This company is unavailable';
  end if;
  if exists (select 1 from business_members where user_id = auth.uid()) then
    raise exception 'This account already belongs to a company';
  end if;
  if exists (
    select 1 from business_invites other_invite
    where lower(trim(other_invite.invited_email)) = v_email
      and other_invite.id <> i.id
      and other_invite.accepted_at is null and other_invite.revoked_at is null
      and other_invite.expires_at > now()
  ) then
    raise exception 'This account has another active company invitation. Ask that company to revoke it first.';
  end if;

  insert into business_members(business_id, user_id, email, role)
  values(i.business_id, auth.uid(), v_email, i.role);
  if i.office_id is not null then
    insert into business_member_offices(business_id, office_id, user_id)
    values(i.business_id, i.office_id, auth.uid());
  else
    insert into business_member_offices(business_id, office_id, user_id)
    select i.business_id, o.id, auth.uid()
    from business_offices o where o.business_id = i.business_id
    order by o.created_at limit 1;
  end if;
  update business_invites
  set accepted_at = now(), accepted_by = auth.uid()
  where id = i.id;
  insert into security_audit_log(actor_id, business_id, action, target_user_id)
  values(auth.uid(), i.business_id, 'invitation_accepted', auth.uid());
  return i.business_id;
end;
$$;

create or replace function public.claim_legacy_business(p_business_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claim public.legacy_business_claims%rowtype;
  v_email text;
  v_office_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in before claiming the existing company';
  end if;
  select lower(email) into v_email
  from auth.users
  where id = auth.uid() and email_confirmed_at is not null;
  if v_email is null then
    raise exception 'Verify your email before claiming the company';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('kito-account-company:' || auth.uid()::text, 0));
  if exists (select 1 from public.business_members where user_id = auth.uid()) then
    raise exception 'This account already belongs to a company';
  end if;

  select * into v_claim
  from public.legacy_business_claims
  where business_id = p_business_id
  for update;
  if not found or v_claim.claimed_at is not null or lower(v_claim.allowed_email) <> v_email then
    raise exception 'This company cannot be claimed by this account';
  end if;
  if exists (select 1 from public.business_members where business_id = p_business_id) then
    raise exception 'This company already has an owner';
  end if;

  update public.businesses
  set user_id = auth.uid()
  where id = p_business_id and user_id is null;
  if not found then
    raise exception 'This company is already linked to an account';
  end if;
  insert into public.business_members(business_id, user_id, email, role)
  values(p_business_id, auth.uid(), v_email, 'owner');
  select id into v_office_id
  from public.business_offices
  where business_id = p_business_id
  order by created_at
  limit 1;
  if v_office_id is null then
    insert into public.business_offices(business_id, name)
    values(p_business_id, 'Main office')
    returning id into v_office_id;
  end if;
  insert into public.business_member_offices(business_id, office_id, user_id)
  values(p_business_id, v_office_id, auth.uid())
  on conflict do nothing;
  update public.legacy_business_claims
  set claimed_by = auth.uid(), claimed_at = now()
  where business_id = p_business_id;
  insert into public.security_audit_log(actor_id, business_id, action)
  values(auth.uid(), p_business_id, 'legacy_company_claimed');
  return p_business_id;
end;
$$;

create or replace function public.update_business_member(
  p_business_id uuid,
  p_user_id uuid,
  p_role text default null,
  p_office_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_role text;
begin
  if auth.uid() is null or not is_business_manager(p_business_id) then
    raise exception 'Company manager access required';
  end if;
  if p_role is null and p_office_id is null then
    raise exception 'Choose a role or office change';
  end if;
  if p_role is not null and p_role not in ('manager', 'worker') then
    raise exception 'Invalid member role';
  end if;

  select role into v_current_role
  from business_members
  where business_id = p_business_id and user_id = p_user_id
  for update;
  if v_current_role is null then
    raise exception 'Team member not found';
  end if;
  if v_current_role = 'owner' then
    raise exception 'The company owner cannot be changed here';
  end if;
  if p_role is not null and not is_business_owner(p_business_id) then
    raise exception 'Only the company owner can change roles';
  end if;
  if p_office_id is not null then
    if v_current_role = 'manager' and not is_business_owner(p_business_id) then
      raise exception 'Only the owner can reassign a manager';
    end if;
    if not exists (
      select 1 from business_offices
      where id = p_office_id and business_id = p_business_id
    ) then
      raise exception 'Office not found';
    end if;
  end if;

  if p_role is not null then
    update business_members set role = p_role
    where business_id = p_business_id and user_id = p_user_id;
  end if;
  if p_office_id is not null then
    delete from business_member_offices
    where business_id = p_business_id and user_id = p_user_id;
    insert into business_member_offices(business_id, office_id, user_id)
    values(p_business_id, p_office_id, p_user_id);
  end if;
  insert into security_audit_log(actor_id, business_id, action, target_user_id, details)
  values(auth.uid(), p_business_id, 'member_access_updated', p_user_id,
    jsonb_build_object('role', p_role, 'office_id', p_office_id));
end;
$$;

create or replace function public.revoke_business_invitation(
  p_business_id uuid,
  p_invitation_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not is_business_manager(p_business_id) then
    raise exception 'Company manager access required';
  end if;
  update business_invites
  set revoked_at = now()
  where id = p_invitation_id and business_id = p_business_id
    and accepted_at is null and revoked_at is null;
  return found;
end;
$$;

revoke all on function public.create_business_invitation(uuid,text,text,uuid,text) from public, anon;
revoke all on function public.update_business_member(uuid,uuid,text,uuid) from public, anon;
revoke all on function public.revoke_business_invitation(uuid,uuid) from public, anon;
revoke all on function public.create_business_for_current_user(text,text,text,text,text,public.currency_enum,boolean,text,text,text,text,text,text) from public, anon;
revoke all on function public.accept_business_invite(text) from public, anon;
grant execute on function public.create_business_invitation(uuid,text,text,uuid,text) to authenticated;
grant execute on function public.update_business_member(uuid,uuid,text,uuid) to authenticated;
grant execute on function public.revoke_business_invitation(uuid,uuid) to authenticated;
grant execute on function public.create_business_for_current_user(text,text,text,text,text,public.currency_enum,boolean,text,text,text,text,text,text) to authenticated;
grant execute on function public.accept_business_invite(text) to authenticated;
revoke all on function public.claim_legacy_business(uuid) from public, anon;
grant execute on function public.claim_legacy_business(uuid) to authenticated;

