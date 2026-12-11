-- Supabase Auth cutover: tenant roles, office scoping, least-privilege policies.
-- Existing company/proforma rows are retained and assigned to a default office.

-- Replace the early enum-based roles while preserving old member rows.
-- The previous migration created policies that compare these enum columns.
-- Drop them before changing the columns to text; they are recreated below
-- after the role model has been migrated.
drop policy if exists business_members_select on business_members;
drop policy if exists business_members_delete on business_members;
drop policy if exists business_invites_select on business_invites;
drop policy if exists business_invites_insert on business_invites;
drop policy if exists business_invites_delete on business_invites;

alter table business_invites drop constraint if exists business_invites_role_check;
alter table business_members alter column role drop default;
alter table business_members alter column role type text using
  case role::text when 'admin' then 'owner' else role::text end;
alter table business_members alter column role set default 'worker';
alter table business_members add constraint business_members_role_check
  check (role in ('owner', 'manager', 'worker'));

alter table business_invites alter column role drop default;
alter table business_invites alter column role type text using
  case role::text when 'admin' then 'manager' else role::text end;
alter table business_invites alter column role set default 'worker';
alter table business_invites add constraint business_invites_role_check
  check (role in ('manager', 'worker'));

-- A user may own more than one tenant. Tenant membership, not businesses.user_id,
-- is the authorization source of truth from this migration onward.
alter table businesses drop constraint if exists businesses_user_id_key;

create table if not exists business_offices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, name)
);
create index if not exists idx_business_offices_business on business_offices(business_id);

create table if not exists business_member_offices (
  business_id uuid not null,
  office_id uuid not null,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (office_id, user_id),
  foreign key (business_id, office_id) references business_offices(business_id, id) on delete cascade,
  foreign key (business_id, user_id) references business_members(business_id, user_id) on delete cascade
);
create index if not exists idx_member_offices_user on business_member_offices(user_id, business_id);

alter table business_offices enable row level security;
alter table business_member_offices enable row level security;

insert into business_offices (business_id, name)
select b.id, 'Main office' from businesses b
where not exists (select 1 from business_offices o where o.business_id = b.id);

insert into business_member_offices (business_id, office_id, user_id)
select m.business_id, o.id, m.user_id
from business_members m
join business_offices o on o.business_id = m.business_id
on conflict do nothing;

alter table documents add column if not exists office_id uuid;
alter table documents add column if not exists created_by uuid references auth.users(id) on delete set null;
update documents d set office_id = o.id
from business_offices o
where o.business_id = d.business_id and d.office_id is null;
alter table documents alter column office_id set not null;
alter table documents add constraint documents_business_office_fkey
  foreign key (business_id, office_id) references business_offices(business_id, id);
create index if not exists idx_documents_business_office_created on documents(business_id, office_id, created_at desc);
create index if not exists idx_documents_created_by on documents(created_by);

-- Existing proformas have no verified creator. They remain visible to company
-- owners/managers; workers cannot inherit access to historical company records.
alter table business_invites add column if not exists invited_email text;
alter table business_invites add column if not exists office_id uuid;
alter table business_invites add column if not exists accepted_by uuid references auth.users(id) on delete set null;
alter table business_invites add constraint business_invites_office_fkey
  foreign key (business_id, office_id) references business_offices(business_id, id);
create index if not exists idx_business_invites_email on business_invites(lower(invited_email));

create table if not exists platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by text not null default 'manual-bootstrap'
);
alter table platform_admins enable row level security;

create table if not exists legacy_business_claims (
  business_id uuid primary key references businesses(id) on delete cascade,
  allowed_email text not null,
  claimed_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table legacy_business_claims enable row level security;

create table if not exists security_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  business_id uuid references businesses(id) on delete set null,
  action text not null,
  target_user_id uuid references auth.users(id) on delete set null,
  target_record_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_security_audit_business_created on security_audit_log(business_id, created_at desc);
alter table security_audit_log enable row level security;

-- Move private bank credentials out of the business row so a worker cannot
-- retrieve them merely by selecting the public company profile.
create table if not exists business_payment_settings (
  business_id uuid primary key references businesses(id) on delete cascade,
  momo_mtn_code text,
  momo_airtel_code text,
  bank_name text,
  bank_branch text,
  bank_account text,
  swift_code text,
  updated_at timestamptz not null default now()
);
insert into business_payment_settings(business_id, momo_mtn_code, momo_airtel_code, bank_name, bank_branch, bank_account, swift_code)
select id, momo_mtn_code, momo_airtel_code, bank_name, bank_branch, bank_account, swift_code from businesses
on conflict (business_id) do nothing;
alter table business_payment_settings enable row level security;
alter table businesses drop column if exists momo_mtn_code;
alter table businesses drop column if exists momo_airtel_code;
alter table businesses drop column if exists bank_name;
alter table businesses drop column if exists bank_branch;
alter table businesses drop column if exists bank_account;
alter table businesses drop column if exists swift_code;

create or replace function is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from platform_admins p where p.user_id = auth.uid()
  );
$$;

create or replace function is_business_member(p_business_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from business_members m
    where m.business_id = p_business_id and m.user_id = auth.uid()
  );
$$;

-- Safe customer-facing company payment instructions for workers. The view owner
-- can read the protected source table; the explicit member predicate is required.
create or replace view business_public_payment
with (security_barrier = true)
as
select p.business_id, p.momo_mtn_code, p.momo_airtel_code
from business_payment_settings p
where is_business_member(p.business_id);
grant select on business_public_payment to authenticated;

create or replace function is_business_manager(p_business_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from business_members m
    where m.business_id = p_business_id and m.user_id = auth.uid()
      and m.role in ('owner', 'manager')
  );
$$;

create or replace function is_business_owner(p_business_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from business_members m
    where m.business_id = p_business_id and m.user_id = auth.uid() and m.role = 'owner'
  );
$$;

create or replace function is_office_member(p_business_id uuid, p_office_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    is_business_manager(p_business_id) or exists (
      select 1 from business_member_offices mo
      where mo.business_id = p_business_id and mo.office_id = p_office_id and mo.user_id = auth.uid()
    )
  );
$$;

create or replace function can_read_document(p_document_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from documents d where d.id = p_document_id
      and (is_platform_admin() or (
        is_business_manager(d.business_id) or (
          is_office_member(d.business_id, d.office_id) and d.created_by = auth.uid()
        )
      ))
  );
$$;

create or replace function add_business_owner_as_admin()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  if new.user_id is null then return new; end if;
  select lower(coalesce(u.email, '')) into v_email from auth.users u where u.id = new.user_id;
  insert into business_members(business_id, user_id, email, role)
  values(new.id, new.user_id, coalesce(v_email, ''), 'owner')
  on conflict(business_id, user_id) do update set role = 'owner', email = excluded.email;
  return new;
end;
$$;

drop trigger if exists businesses_add_owner_member on businesses;
create trigger businesses_add_owner_member after insert on businesses
for each row execute function add_business_owner_as_admin();

create or replace function create_business_for_current_user(
  p_name text, p_tin text, p_address text, p_phone text, p_email text,
  p_default_currency currency_enum, p_vat_enabled boolean,
  p_momo_mtn text default null, p_momo_airtel text default null,
  p_bank_name text default null, p_bank_branch text default null,
  p_bank_account text default null, p_swift_code text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_business_id uuid; v_office_id uuid; v_email text;
begin
  if auth.uid() is null then raise exception 'Sign in to create a company'; end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_address), '') = '' or coalesce(trim(p_phone), '') = '' then
    raise exception 'Company name, address, and phone are required';
  end if;
  select lower(coalesce(email, '')) into v_email from auth.users where id = auth.uid();
  insert into businesses(user_id, name, tin, address, phone, email, default_currency, default_vat_enabled)
  values(auth.uid(), trim(p_name), nullif(trim(p_tin), ''), trim(p_address), trim(p_phone),
    nullif(trim(p_email), ''), coalesce(p_default_currency, 'UGX'), coalesce(p_vat_enabled, true))
  returning id into v_business_id;
  insert into business_payment_settings(business_id, momo_mtn_code, momo_airtel_code, bank_name, bank_branch, bank_account, swift_code)
  values(v_business_id, nullif(trim(p_momo_mtn), ''), nullif(trim(p_momo_airtel), ''),
    nullif(trim(p_bank_name), ''), nullif(trim(p_bank_branch), ''), nullif(trim(p_bank_account), ''), nullif(trim(p_swift_code), ''));
  insert into business_offices(business_id, name) values(v_business_id, 'Main office') returning id into v_office_id;
  insert into business_member_offices(business_id, office_id, user_id) values(v_business_id, v_office_id, auth.uid());
  insert into security_audit_log(actor_id, business_id, action) values(auth.uid(), v_business_id, 'company_created');
  return v_business_id;
end;
$$;

create or replace function claim_legacy_business(p_business_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_claim legacy_business_claims%rowtype; v_email text; v_office_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in before claiming the existing company'; end if;
  select lower(coalesce(email, '')) into v_email from auth.users
    where id = auth.uid() and email_confirmed_at is not null;
  if v_email is null then raise exception 'Verify your email before claiming the company'; end if;
  select * into v_claim from legacy_business_claims where business_id = p_business_id for update;
  if not found or v_claim.claimed_at is not null or lower(v_claim.allowed_email) <> v_email then
    raise exception 'This company cannot be claimed by this account';
  end if;
  if exists (select 1 from business_members where business_id = p_business_id) then
    raise exception 'This company already has an owner';
  end if;
  update businesses set user_id = auth.uid() where id = p_business_id and user_id is null;
  if not found then raise exception 'This company is already linked to an account'; end if;
  insert into business_members(business_id, user_id, email, role)
    values(p_business_id, auth.uid(), v_email, 'owner');
  select id into v_office_id from business_offices where business_id = p_business_id order by created_at limit 1;
  if v_office_id is null then
    insert into business_offices(business_id, name) values(p_business_id, 'Main office') returning id into v_office_id;
  end if;
  insert into business_member_offices(business_id, office_id, user_id)
    values(p_business_id, v_office_id, auth.uid()) on conflict do nothing;
  update legacy_business_claims set claimed_by = auth.uid(), claimed_at = now() where business_id = p_business_id;
  insert into security_audit_log(actor_id, business_id, action) values(auth.uid(), p_business_id, 'legacy_company_claimed');
  return p_business_id;
end;
$$;

-- Replace every earlier permissive policy. Child rows inherit office visibility
-- from their parent proforma. Workers can read shared customers/items but only
-- managers can alter their shared records.
drop policy if exists businesses_select on businesses;
drop policy if exists businesses_insert on businesses;
drop policy if exists businesses_update on businesses;
drop policy if exists businesses_delete on businesses;
create policy businesses_select on businesses for select to authenticated
  using (is_platform_admin() or is_business_member(id));
create policy businesses_update on businesses for update to authenticated
  using (is_business_manager(id)) with check (is_business_manager(id));
create policy businesses_delete on businesses for delete to authenticated
  using (is_platform_admin() or is_business_owner(id));

drop policy if exists clients_select on clients;
drop policy if exists clients_insert on clients;
drop policy if exists clients_update on clients;
drop policy if exists clients_delete on clients;
create policy clients_select on clients for select to authenticated
  using (is_platform_admin() or is_business_member(business_id));
create policy clients_insert on clients for insert to authenticated
  with check (is_business_member(business_id));
create policy clients_update on clients for update to authenticated
  using (is_business_manager(business_id)) with check (is_business_manager(business_id));
create policy clients_delete on clients for delete to authenticated
  using (is_business_manager(business_id));

drop policy if exists items_select on items;
drop policy if exists items_insert on items;
drop policy if exists items_update on items;
drop policy if exists items_delete on items;
create policy items_select on items for select to authenticated
  using (is_platform_admin() or is_business_member(business_id));
create policy items_insert on items for insert to authenticated
  with check (is_business_member(business_id));
create policy items_update on items for update to authenticated
  using (is_business_manager(business_id)) with check (is_business_manager(business_id));
create policy items_delete on items for delete to authenticated
  using (is_business_manager(business_id));

drop policy if exists documents_select on documents;
drop policy if exists documents_insert on documents;
drop policy if exists documents_update on documents;
drop policy if exists documents_delete on documents;
create policy documents_select on documents for select to authenticated
  using (is_platform_admin() or is_business_manager(business_id)
    or (is_office_member(business_id, office_id) and created_by = auth.uid()));
create policy documents_insert on documents for insert to authenticated
  with check (is_business_member(business_id) and is_office_member(business_id, office_id)
    and created_by = auth.uid());
create policy documents_update on documents for update to authenticated
  using (is_business_manager(business_id) or (is_office_member(business_id, office_id)
    and created_by = auth.uid() and status in ('draft', 'sent', 'viewed')))
  with check (is_business_manager(business_id) or (is_office_member(business_id, office_id)
    and created_by = auth.uid() and status in ('draft', 'sent', 'viewed')));
create policy documents_delete on documents for delete to authenticated
  using (is_business_manager(business_id) or (is_office_member(business_id, office_id)
    and created_by = auth.uid() and status in ('draft', 'sent', 'viewed')));

drop policy if exists document_lines_select on document_lines;
drop policy if exists document_lines_insert on document_lines;
drop policy if exists document_lines_update on document_lines;
drop policy if exists document_lines_delete on document_lines;
create policy document_lines_select on document_lines for select to authenticated
  using (can_read_document(document_id));
create policy document_lines_insert on document_lines for insert to authenticated
  with check (exists(select 1 from documents d where d.id = document_id
    and (is_business_manager(d.business_id) or (d.created_by = auth.uid() and is_office_member(d.business_id, d.office_id)))));
create policy document_lines_update on document_lines for update to authenticated
  using (exists(select 1 from documents d where d.id = document_id
    and (is_business_manager(d.business_id) or (d.created_by = auth.uid() and d.status in ('draft','sent','viewed')))))
  with check (exists(select 1 from documents d where d.id = document_id
    and (is_business_manager(d.business_id) or (d.created_by = auth.uid() and d.status in ('draft','sent','viewed')))));
create policy document_lines_delete on document_lines for delete to authenticated
  using (exists(select 1 from documents d where d.id = document_id
    and (is_business_manager(d.business_id) or (d.created_by = auth.uid() and d.status in ('draft','sent','viewed')))));

drop policy if exists activity_log_select on activity_log;
drop policy if exists activity_log_insert on activity_log;
create policy activity_log_select on activity_log for select to authenticated
  using (can_read_document(document_id));
create policy activity_log_insert on activity_log for insert to authenticated
  with check (exists(select 1 from documents d where d.id = document_id
    and (is_business_manager(d.business_id) or d.created_by = auth.uid())));

drop policy if exists business_members_select on business_members;
drop policy if exists business_members_delete on business_members;
create policy business_members_select on business_members for select to authenticated
  using (user_id = auth.uid() or is_platform_admin() or is_business_manager(business_id));
create policy business_members_delete on business_members for delete to authenticated
  using (is_business_owner(business_id) and role <> 'owner' and user_id <> auth.uid());

drop policy if exists business_invites_select on business_invites;
drop policy if exists business_invites_insert on business_invites;
drop policy if exists business_invites_delete on business_invites;
create policy business_invites_select on business_invites for select to authenticated
  using (is_platform_admin() or is_business_manager(business_id));
create policy business_invites_insert on business_invites for insert to authenticated
  with check (is_business_manager(business_id) and created_by = auth.uid()
    and invited_email is not null and role in ('manager','worker')
    and (role = 'worker' or is_business_owner(business_id)));
create policy business_invites_delete on business_invites for delete to authenticated
  using (is_business_manager(business_id));

create policy business_offices_select on business_offices for select to authenticated
  using (is_platform_admin() or is_office_member(business_id, id));
create policy business_offices_insert on business_offices for insert to authenticated
  with check (is_business_manager(business_id));
create policy business_offices_update on business_offices for update to authenticated
  using (is_business_manager(business_id)) with check (is_business_manager(business_id));
create policy business_offices_delete on business_offices for delete to authenticated
  using (is_business_manager(business_id));

create policy member_offices_select on business_member_offices for select to authenticated
  using (user_id = auth.uid() or is_platform_admin() or is_business_manager(business_id));
create policy member_offices_manage on business_member_offices for all to authenticated
  using (is_business_manager(business_id)) with check (is_business_manager(business_id));

create policy platform_admins_select on platform_admins for select to authenticated using (is_platform_admin());
create policy legacy_claims_no_client_access on legacy_business_claims for all to authenticated using (false) with check (false);
create policy security_audit_read on security_audit_log for select to authenticated
  using (is_platform_admin() or (business_id is not null and is_business_manager(business_id)));
create policy payment_settings_manager_read on business_payment_settings for select to authenticated
  using (is_platform_admin() or is_business_manager(business_id));
create policy payment_settings_manager_write on business_payment_settings for all to authenticated
  using (is_business_manager(business_id)) with check (is_business_manager(business_id));

-- Old local/service-role entry points must not remain executable by clients.
revoke all on function create_proforma(uuid, uuid, jsonb, boolean, date, text, text, text, text) from public, anon, authenticated;
revoke all on function accept_business_invite(text) from public, anon, authenticated;
grant execute on function create_business_for_current_user(text,text,text,text,text,currency_enum,boolean,text,text,text,text,text,text) to authenticated;
grant execute on function claim_legacy_business(uuid) to authenticated;
grant execute on function is_business_member(uuid) to authenticated;
grant execute on function is_business_manager(uuid) to authenticated;
grant execute on function is_business_owner(uuid) to authenticated;
grant execute on function is_office_member(uuid,uuid) to authenticated;
grant execute on function can_read_document(uuid) to authenticated;

