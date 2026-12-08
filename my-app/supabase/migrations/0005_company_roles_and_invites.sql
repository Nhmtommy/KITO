-- First registered account owns a company as admin; coworkers join with a
-- one-use link. Every existing business owner is backfilled as an admin.

do $$ begin
  create type business_role as enum ('admin', 'worker');
exception when duplicate_object then null;
end $$;

create table if not exists business_members (
  business_id uuid not null references businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  role business_role not null default 'worker',
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index if not exists idx_business_members_user on business_members(user_id);
alter table business_members enable row level security;

create table if not exists business_invites (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  token_hash text not null unique,
  role business_role not null default 'worker' check (role = 'worker'),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_business_invites_business on business_invites(business_id, created_at desc);
alter table business_invites enable row level security;

create or replace function is_business_member(p_business_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from business_members m
    where m.business_id = p_business_id and m.user_id = auth.uid()
  );
$$;

create or replace function is_business_admin(p_business_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from business_members m
    where m.business_id = p_business_id and m.user_id = auth.uid() and m.role = 'admin'
  );
$$;

create or replace function owns_business(p_business_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select is_business_member(p_business_id);
$$;

insert into business_members (business_id, user_id, email, role)
select b.id, b.user_id, coalesce(u.email, ''), 'admin'
from businesses b join auth.users u on u.id = b.user_id
on conflict (business_id, user_id) do nothing;

create or replace function add_business_owner_as_admin()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  owner_email text;
begin
  select coalesce(u.email, '') into owner_email from auth.users u where u.id = new.user_id;
  insert into business_members (business_id, user_id, email, role)
  values (new.id, new.user_id, coalesce(owner_email, ''), 'admin')
  on conflict (business_id, user_id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists businesses_add_owner_member on businesses;
create trigger businesses_add_owner_member
  after insert on businesses for each row execute function add_business_owner_as_admin();

drop policy if exists businesses_select on businesses;
create policy businesses_select on businesses for select using (is_business_member(id));
drop policy if exists businesses_update on businesses;
create policy businesses_update on businesses for update using (is_business_admin(id))
  with check (is_business_admin(id));
drop policy if exists businesses_delete on businesses;
create policy businesses_delete on businesses for delete using (is_business_admin(id));

create policy business_members_select on business_members for select
  using (user_id = auth.uid() or is_business_admin(business_id));
create policy business_members_delete on business_members for delete
  using (is_business_admin(business_id) and role = 'worker' and user_id <> auth.uid());
create policy business_invites_select on business_invites for select
  using (is_business_admin(business_id));
create policy business_invites_insert on business_invites for insert
  with check (is_business_admin(business_id) and created_by = auth.uid() and role = 'worker');
create policy business_invites_delete on business_invites for delete
  using (is_business_admin(business_id));

create or replace function accept_business_invite(p_token_hash text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_invite business_invites%rowtype;
  v_email text;
begin
  if auth.uid() is null then raise exception 'Please sign in before using this invite'; end if;
  select lower(u.email) into v_email from auth.users u where u.id = auth.uid();
  if v_email is null then raise exception 'Account email could not be found'; end if;

  select * into v_invite from business_invites i
  where i.token_hash = p_token_hash and i.accepted_at is null and i.expires_at > now()
  for update;
  if not found then raise exception 'This worker invite is invalid, expired, or already used'; end if;

  if exists (select 1 from business_members m where m.business_id = v_invite.business_id and m.user_id = auth.uid()) then
    raise exception 'This account already belongs to the company';
  end if;

  insert into business_members (business_id, user_id, email, role)
  values (v_invite.business_id, auth.uid(), v_email, 'worker');
  update business_invites set accepted_at = now() where id = v_invite.id;
  return v_invite.business_id;
end;
$$;
revoke all on function accept_business_invite(text) from public;
grant execute on function accept_business_invite(text) to authenticated;

-- Let workers create proformas through the same atomic transaction as admins.
create or replace function create_proforma(
  p_business_id uuid,
  p_client_id uuid,
  p_lines jsonb,
  p_vat_enabled boolean,
  p_valid_until date,
  p_notes text default null,
  p_vehicle text default null,
  p_registration_number text default null,
  p_mileage text default null
)
returns table(document_id uuid, document_number text, subtotal numeric, vat_amount numeric, total numeric)
language plpgsql security definer set search_path = public as $$
declare
  v_year integer := extract(year from current_date)::integer;
  v_next integer;
  v_number text;
  v_document_id uuid := gen_random_uuid();
  v_subtotal numeric(15,2);
  v_vat numeric(15,2);
  v_total numeric(15,2);
begin
  if not is_business_member(p_business_id) then raise exception 'Business not found or access denied'; end if;
  if not exists (select 1 from clients c where c.id = p_client_id and c.business_id = p_business_id) then
    raise exception 'Client not found';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'Add at least one line item'; end if;
  if p_valid_until is null or p_valid_until < current_date then raise exception 'Validity date must be today or later'; end if;

  select round(coalesce(sum(x.quantity * x.unit_price), 0), 2) into v_subtotal
  from jsonb_to_recordset(p_lines) as x(quantity numeric, unit_price numeric);
  if exists (select 1 from jsonb_to_recordset(p_lines) as x(quantity numeric, unit_price numeric)
    where x.quantity <= 0 or x.unit_price < 0) then
    raise exception 'Line quantities must be positive and prices cannot be negative';
  end if;
  v_vat := case when p_vat_enabled then round(v_subtotal * 0.18, 2) else 0 end;
  v_total := v_subtotal + v_vat;

  insert into document_number_counters (business_id, document_year, last_number)
  values (p_business_id, v_year, 1)
  on conflict (business_id, document_year)
  do update set last_number = document_number_counters.last_number + 1
  returning last_number into v_next;
  v_number := 'PI-' || v_year::text || '-' || lpad(v_next::text, greatest(4, length(v_next::text)), '0');

  insert into documents (id, business_id, client_id, number, status, currency, exchange_rate,
    subtotal, vat_amount, total, vat_enabled, valid_until, notes, vehicle, registration_number, mileage)
  values (v_document_id, p_business_id, p_client_id, v_number, 'draft', 'UGX', 1,
    v_subtotal, v_vat, v_total, p_vat_enabled, p_valid_until::timestamptz, nullif(trim(p_notes), ''),
    nullif(trim(p_vehicle), ''), nullif(trim(p_registration_number), ''), nullif(trim(p_mileage), ''));

  insert into document_lines (document_id, item_id, description, hs_code, quantity, unit_price, line_total, "order")
  select v_document_id, x.item_id, trim(x.description), nullif(trim(x.hs_code), ''),
    x.quantity, x.unit_price, round(x.quantity * x.unit_price, 2), x.line_order
  from jsonb_to_recordset(p_lines) as x(item_id uuid, description text, hs_code text,
    quantity numeric, unit_price numeric, line_order integer)
  order by x.line_order;

  if exists (select 1 from document_lines dl where dl.document_id = v_document_id and dl.item_id is not null
    and not exists (select 1 from items i where i.id = dl.item_id and i.business_id = p_business_id)) then
    raise exception 'Product not found';
  end if;
  insert into activity_log (document_id, action, metadata)
  values (v_document_id, 'created', jsonb_build_object('number', v_number));
  return query select v_document_id, v_number, v_subtotal, v_vat, v_total;
end;
$$;

revoke all on function create_proforma(uuid, uuid, jsonb, boolean, date, text, text, text, text) from public;
grant execute on function create_proforma(uuid, uuid, jsonb, boolean, date, text, text, text, text) to authenticated;
