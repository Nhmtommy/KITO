-- Authenticated, office-aware mutations. These RPCs run as the database owner,
-- so every tenant and role check is explicit before touching tenant rows.

alter table businesses add column if not exists suspended_at timestamptz;
alter table businesses drop constraint if exists businesses_user_id_fkey;
alter table businesses add constraint businesses_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

create or replace function is_business_member(p_business_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and exists(select 1 from business_members m join businesses b on b.id=m.business_id
    where m.business_id=p_business_id and m.user_id=auth.uid() and b.suspended_at is null);
$$;

create or replace function is_business_manager(p_business_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and exists(select 1 from business_members m join businesses b on b.id=m.business_id
    where m.business_id=p_business_id and m.user_id=auth.uid() and m.role in ('owner','manager') and b.suspended_at is null);
$$;

create or replace function is_business_owner(p_business_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and exists(select 1 from business_members m join businesses b on b.id=m.business_id
    where m.business_id=p_business_id and m.user_id=auth.uid() and m.role='owner' and b.suspended_at is null);
$$;

create or replace function is_office_member(p_business_id uuid,p_office_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and exists(select 1 from businesses b where b.id=p_business_id and b.suspended_at is null)
    and (is_business_manager(p_business_id) or exists(select 1 from business_member_offices mo
      where mo.business_id=p_business_id and mo.office_id=p_office_id and mo.user_id=auth.uid()));
$$;

create or replace function is_platform_admin()
returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and exists(select 1 from platform_admins where user_id=auth.uid());
$$;

create or replace view business_public_payment
with (security_barrier=true)
as select p.business_id,p.momo_mtn_code,p.momo_airtel_code
from business_payment_settings p
where is_business_member(p.business_id) or is_platform_admin();
grant select on business_public_payment to authenticated;

drop policy if exists clients_insert on clients;
create policy clients_insert on clients for insert to authenticated with check (is_business_manager(business_id));
drop policy if exists items_insert on items;
create policy items_insert on items for insert to authenticated with check (is_business_member(business_id));
drop policy if exists businesses_delete on businesses;
drop policy if exists business_members_delete on business_members;
drop policy if exists member_offices_manage on business_member_offices;

-- Monetary documents are mutated only through the validated transactional RPCs.
revoke insert,update,delete on documents,document_lines,activity_log from anon,authenticated;
revoke update,delete on businesses from anon,authenticated;
grant update(logo_url) on businesses to authenticated;
revoke insert,update,delete on business_payment_settings from anon,authenticated;

create or replace function create_proforma_for_office(
  p_business_id uuid, p_office_id uuid, p_client_id uuid, p_lines jsonb,
  p_vat_enabled boolean, p_document_date date, p_notes text default null,
  p_vehicle text default null, p_registration_number text default null, p_mileage text default null
)
returns table(document_id uuid, document_number text, subtotal numeric, vat_amount numeric, total numeric)
language plpgsql security definer set search_path = public as $$
declare
  v_year integer := extract(year from coalesce(p_document_date, current_date))::integer;
  v_next integer; v_number text; v_id uuid := gen_random_uuid();
  v_subtotal numeric(15,2); v_vat numeric(15,2); v_total numeric(15,2);
begin
  if auth.uid() is null or not is_office_member(p_business_id, p_office_id) then
    raise exception 'Company or office access denied';
  end if;
  if not exists (select 1 from clients c where c.id = p_client_id and c.business_id = p_business_id) then
    raise exception 'Customer not found';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'Add at least one line item'; end if;
  if exists (select 1 from jsonb_to_recordset(p_lines) as x(description text, quantity numeric, unit_price numeric)
    where nullif(trim(x.description),'') is null or x.quantity is null or x.quantity <= 0 or x.unit_price is null or x.unit_price < 0) then
    raise exception 'Check descriptions, quantities and prices on all line items';
  end if;
  if exists (select 1 from jsonb_to_recordset(p_lines) as x(item_id uuid)
    where x.item_id is not null and not exists (select 1 from items i where i.id=x.item_id and i.business_id=p_business_id)) then
    raise exception 'Saved product not found';
  end if;
  select round(coalesce(sum(x.quantity*x.unit_price),0),2) into v_subtotal
    from jsonb_to_recordset(p_lines) as x(quantity numeric, unit_price numeric);
  v_vat := case when p_vat_enabled then round(v_subtotal*0.18,2) else 0 end;
  v_total := v_subtotal+v_vat;
  insert into document_number_counters(business_id,document_year,last_number) values(p_business_id,v_year,1)
    on conflict(business_id,document_year) do update set last_number=document_number_counters.last_number+1 returning last_number into v_next;
  v_number := 'PI-'||v_year::text||'-'||lpad(v_next::text,greatest(4,length(v_next::text)),'0');
  insert into documents(id,business_id,office_id,created_by,client_id,number,status,currency,exchange_rate,
    subtotal,vat_amount,total,vat_enabled,valid_until,notes,vehicle,registration_number,mileage)
  values(v_id,p_business_id,p_office_id,auth.uid(),p_client_id,v_number,'draft','UGX',1,v_subtotal,v_vat,v_total,
    p_vat_enabled,coalesce(p_document_date,current_date)::timestamptz,nullif(trim(p_notes),''),
    nullif(trim(p_vehicle),''),nullif(trim(p_registration_number),''),nullif(trim(p_mileage),''));
  insert into document_lines(document_id,item_id,description,hs_code,quantity,unit_price,line_total,"order")
  select v_id,x.item_id,trim(x.description),nullif(trim(x.hs_code),''),x.quantity,x.unit_price,
    round(x.quantity*x.unit_price,2),x.line_order
  from jsonb_to_recordset(p_lines) as x(item_id uuid,description text,hs_code text,quantity numeric,unit_price numeric,line_order integer)
  order by x.line_order;
  insert into activity_log(document_id,action,metadata) values(v_id,'created',jsonb_build_object('number',v_number));
  insert into security_audit_log(actor_id,business_id,action,target_record_id)
    values(auth.uid(),p_business_id,'proforma_created',v_id::text);
  return query select v_id,v_number,v_subtotal,v_vat,v_total;
end; $$;

-- Keep the existing edit contract while adding a strict office/creator boundary.
create or replace function update_proforma(
  p_business_id uuid, p_document_id uuid, p_client_id uuid, p_lines jsonb,
  p_vat_enabled boolean, p_valid_until date, p_notes text default null,
  p_vehicle text default null, p_registration_number text default null, p_mileage text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare d documents%rowtype; v_subtotal numeric(15,2); v_vat numeric(15,2); v_total numeric(15,2);
begin
  select * into d from documents where id=p_document_id and business_id=p_business_id for update;
  if not found then raise exception 'Proforma not found'; end if;
  if not (is_business_manager(p_business_id) or
    (d.created_by=auth.uid() and is_office_member(p_business_id,d.office_id) and d.status in ('draft','sent','viewed'))) then
    raise exception 'You do not have permission to edit this proforma';
  end if;
  if not exists(select 1 from clients c where c.id=p_client_id and c.business_id=p_business_id) then raise exception 'Customer not found'; end if;
  if jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)=0 then raise exception 'Add at least one line item'; end if;
  if exists(select 1 from jsonb_to_recordset(p_lines) as x(description text,quantity numeric,unit_price numeric)
    where nullif(trim(x.description),'') is null or x.quantity is null or x.quantity<=0 or x.unit_price is null or x.unit_price<0) then
    raise exception 'Check descriptions, quantities and prices on all line items';
  end if;
  if exists(select 1 from jsonb_to_recordset(p_lines) as x(item_id uuid) where x.item_id is not null and
    not exists(select 1 from items i where i.id=x.item_id and i.business_id=p_business_id)) then raise exception 'Saved product not found'; end if;
  select round(coalesce(sum(x.quantity*x.unit_price),0),2) into v_subtotal from jsonb_to_recordset(p_lines) as x(quantity numeric,unit_price numeric);
  v_vat:=case when p_vat_enabled then round(v_subtotal*0.18,2) else 0 end; v_total:=v_subtotal+v_vat;
  update documents set client_id=p_client_id,subtotal=v_subtotal,vat_amount=v_vat,total=v_total,vat_enabled=p_vat_enabled,
    valid_until=coalesce(p_valid_until,current_date)::timestamptz,notes=nullif(trim(p_notes),''),vehicle=nullif(trim(p_vehicle),''),
    registration_number=nullif(trim(p_registration_number),''),mileage=nullif(trim(p_mileage),'') where id=p_document_id;
  delete from document_lines where document_id=p_document_id;
  insert into document_lines(document_id,item_id,description,hs_code,quantity,unit_price,line_total,"order")
  select p_document_id,x.item_id,trim(x.description),nullif(trim(x.hs_code),''),x.quantity,x.unit_price,round(x.quantity*x.unit_price,2),x.line_order
  from jsonb_to_recordset(p_lines) as x(item_id uuid,description text,hs_code text,quantity numeric,unit_price numeric,line_order integer) order by x.line_order;
  insert into activity_log(document_id,action,metadata) values(p_document_id,'updated',jsonb_build_object('number',d.number));
  insert into security_audit_log(actor_id,business_id,action,target_record_id) values(auth.uid(),p_business_id,'proforma_updated',p_document_id::text);
end; $$;

create or replace function delete_proforma(p_business_id uuid,p_document_id uuid)
returns boolean language plpgsql security definer set search_path=public as $$
declare d documents%rowtype;
begin
  select * into d from documents where id=p_document_id and business_id=p_business_id for update;
  if not found then return false; end if;
  if not (is_business_manager(p_business_id) or
    (d.created_by=auth.uid() and is_office_member(p_business_id,d.office_id) and d.status in ('draft','sent','viewed'))) then
    raise exception 'You do not have permission to delete this proforma';
  end if;
  delete from documents where id=p_document_id;
  insert into security_audit_log(actor_id,business_id,action,target_record_id) values(auth.uid(),p_business_id,'proforma_deleted',p_document_id::text);
  return true;
end; $$;

create or replace function confirm_proforma(p_business_id uuid,p_document_id uuid)
returns boolean language plpgsql security definer set search_path=public as $$
declare v_number text;
begin
  if not is_business_manager(p_business_id) then raise exception 'Only company owners and managers can confirm proformas'; end if;
  update documents set status='accepted',accepted_at=now() where id=p_document_id and business_id=p_business_id and status in ('draft','sent','viewed') returning number into v_number;
  if not found then
    if exists(select 1 from documents where id=p_document_id and business_id=p_business_id) then raise exception 'Only pending proformas can be confirmed'; end if;
    return false;
  end if;
  insert into activity_log(document_id,action,metadata) values(p_document_id,'confirmed',jsonb_build_object('number',v_number));
  insert into security_audit_log(actor_id,business_id,action,target_record_id) values(auth.uid(),p_business_id,'proforma_confirmed',p_document_id::text);
  return true;
end; $$;

create or replace function update_business_profile(
  p_business_id uuid,p_name text,p_tin text,p_address text,p_phone text,p_email text,
  p_momo_mtn text,p_momo_airtel text
)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_business_manager(p_business_id) then raise exception 'Only company owners and managers can update company settings'; end if;
  if nullif(trim(p_name),'') is null or nullif(trim(p_address),'') is null or nullif(trim(p_phone),'') is null then
    raise exception 'Company name, address, and phone are required';
  end if;
  update businesses set name=trim(p_name),tin=nullif(trim(p_tin),''),address=trim(p_address),phone=trim(p_phone),email=nullif(trim(p_email),'') where id=p_business_id;
  insert into business_payment_settings(business_id,momo_mtn_code,momo_airtel_code) values(p_business_id,nullif(trim(p_momo_mtn),''),nullif(trim(p_momo_airtel),''))
  on conflict(business_id) do update set momo_mtn_code=excluded.momo_mtn_code,momo_airtel_code=excluded.momo_airtel_code,updated_at=now();
  insert into security_audit_log(actor_id,business_id,action) values(auth.uid(),p_business_id,'business_profile_updated');
end; $$;

create or replace function accept_business_invite(p_token_hash text)
returns uuid language plpgsql security definer set search_path=public as $$
declare i business_invites%rowtype; v_email text;
begin
  if auth.uid() is null then raise exception 'Sign in before accepting this invitation'; end if;
  select lower(email) into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
  if v_email is null then raise exception 'Verify your email before accepting this invitation'; end if;
  select * into i from business_invites where token_hash=p_token_hash and accepted_at is null and expires_at>now() for update;
  if not found or lower(i.invited_email)<>v_email then raise exception 'Invitation is invalid, expired, or belongs to another email'; end if;
  if exists(select 1 from business_members where business_id=i.business_id and user_id=auth.uid()) then raise exception 'This account already belongs to the company'; end if;
  insert into business_members(business_id,user_id,email,role) values(i.business_id,auth.uid(),v_email,i.role);
  if i.office_id is not null then
    insert into business_member_offices(business_id,office_id,user_id) values(i.business_id,i.office_id,auth.uid());
  else
    insert into business_member_offices(business_id,office_id,user_id)
      select i.business_id,o.id,auth.uid() from business_offices o where o.business_id=i.business_id order by o.created_at limit 1;
  end if;
  update business_invites set accepted_at=now(),accepted_by=auth.uid() where id=i.id;
  insert into security_audit_log(actor_id,business_id,action,target_user_id) values(auth.uid(),i.business_id,'invitation_accepted',auth.uid());
  return i.business_id;
end; $$;

create or replace function set_member_role(p_business_id uuid,p_user_id uuid,p_role text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_business_owner(p_business_id) then raise exception 'Only the company owner can change roles'; end if;
  if p_role not in ('manager','worker') then raise exception 'Invalid member role'; end if;
  update business_members set role=p_role where business_id=p_business_id and user_id=p_user_id and role<>'owner';
  if not found then raise exception 'Member not found or cannot be changed'; end if;
  insert into security_audit_log(actor_id,business_id,action,target_user_id) values(auth.uid(),p_business_id,'member_role_changed',p_user_id);
end; $$;

create or replace function remove_business_member(p_business_id uuid,p_user_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_business_manager(p_business_id) then raise exception 'Only company owners and managers can remove team members'; end if;
  if exists(select 1 from business_members where business_id=p_business_id and user_id=p_user_id and role='owner') then raise exception 'The company owner cannot be removed'; end if;
  if is_business_manager(p_business_id) and not is_business_owner(p_business_id) and exists(
    select 1 from business_members where business_id=p_business_id and user_id=p_user_id and role='manager') then
    raise exception 'Only the company owner can remove a manager';
  end if;
  delete from business_members where business_id=p_business_id and user_id=p_user_id;
  if not found then raise exception 'Team member not found'; end if;
  insert into security_audit_log(actor_id,business_id,action,target_user_id) values(auth.uid(),p_business_id,'member_removed',p_user_id);
end; $$;

create or replace function assign_member_office(p_business_id uuid,p_user_id uuid,p_office_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v_role text;
begin
  if not is_business_manager(p_business_id) then raise exception 'Only company owners and managers can assign offices'; end if;
  select role into v_role from business_members where business_id=p_business_id and user_id=p_user_id;
  if v_role is null then raise exception 'Team member not found'; end if;
  if v_role='manager' and not is_business_owner(p_business_id) then raise exception 'Only the owner can reassign a manager'; end if;
  if not exists(select 1 from business_offices where id=p_office_id and business_id=p_business_id) then raise exception 'Office not found'; end if;
  delete from business_member_offices where business_id=p_business_id and user_id=p_user_id;
  insert into business_member_offices(business_id,office_id,user_id) values(p_business_id,p_office_id,p_user_id) on conflict do nothing;
  insert into security_audit_log(actor_id,business_id,action,target_user_id,details)
    values(auth.uid(),p_business_id,'member_office_assigned',p_user_id,jsonb_build_object('office_id',p_office_id));
end; $$;

create or replace function set_business_suspension(p_business_id uuid,p_suspended boolean)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_platform_admin() then raise exception 'Platform administrator access required'; end if;
  update businesses set suspended_at=case when p_suspended then now() else null end where id=p_business_id;
  if not found then raise exception 'Company not found'; end if;
  insert into security_audit_log(actor_id,business_id,action,details)
    values(auth.uid(),p_business_id,case when p_suspended then 'company_suspended' else 'company_reactivated' end,'{}'::jsonb);
end; $$;

drop policy if exists document_lines_update on document_lines;
create policy document_lines_update on document_lines for update to authenticated
  using (exists(select 1 from documents d where d.id=document_id and
    (is_business_manager(d.business_id) or (d.created_by=auth.uid() and is_office_member(d.business_id,d.office_id) and d.status in ('draft','sent','viewed')))))
  with check (exists(select 1 from documents d where d.id=document_id and
    (is_business_manager(d.business_id) or (d.created_by=auth.uid() and is_office_member(d.business_id,d.office_id) and d.status in ('draft','sent','viewed')))));
drop policy if exists document_lines_delete on document_lines;
create policy document_lines_delete on document_lines for delete to authenticated
  using (exists(select 1 from documents d where d.id=document_id and
    (is_business_manager(d.business_id) or (d.created_by=auth.uid() and is_office_member(d.business_id,d.office_id) and d.status in ('draft','sent','viewed')))));
drop policy if exists activity_log_insert on activity_log;
create policy activity_log_insert on activity_log for insert to authenticated
  with check (exists(select 1 from documents d where d.id=document_id and
    (is_business_manager(d.business_id) or (d.created_by=auth.uid() and is_office_member(d.business_id,d.office_id)))));

-- Logos remain publicly readable for customer PDFs, but only a company manager
-- may create or remove objects beneath that company's storage folder.
drop policy if exists company_logo_manager_insert on storage.objects;
create policy company_logo_manager_insert on storage.objects for insert to authenticated
  with check (bucket_id='business-logos' and case when (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    then is_business_manager(((storage.foldername(name))[1])::uuid) else false end);
drop policy if exists company_logo_manager_delete on storage.objects;
create policy company_logo_manager_delete on storage.objects for delete to authenticated
  using (bucket_id='business-logos' and case when (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    then is_business_manager(((storage.foldername(name))[1])::uuid) else false end);

create or replace function audit_tenant_security_change()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_business_id uuid; v_action text; v_target text; v_details jsonb;
begin
  if tg_table_name='businesses' then v_business_id:=coalesce(new.id,old.id);
  else v_business_id:=coalesce(new.business_id,old.business_id); end if;
  v_action := tg_table_name||'_'||lower(tg_op);
  v_target := coalesce(to_jsonb(new)->>'id',to_jsonb(old)->>'id');
  if tg_table_name='business_invites' then
    v_target := coalesce(to_jsonb(new)->>'invited_email',to_jsonb(old)->>'invited_email');
    v_details := jsonb_build_object('role',coalesce(to_jsonb(new)->>'role',to_jsonb(old)->>'role'));
  elsif tg_table_name='business_offices' then
    v_details := jsonb_build_object('office_name',coalesce(to_jsonb(new)->>'name',to_jsonb(old)->>'name'));
  elsif tg_table_name='businesses' and (tg_op<>'UPDATE' or new.logo_url is distinct from old.logo_url) then
    v_action := 'business_logo_changed';
  end if;
  if tg_table_name<>'businesses' or v_action='business_logo_changed' then
    insert into security_audit_log(actor_id,business_id,action,target_record_id,details)
      values(auth.uid(),v_business_id,v_action,v_target,coalesce(v_details,'{}'::jsonb));
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end; $$;
drop trigger if exists audit_business_invites on business_invites;
create trigger audit_business_invites after insert or update or delete on business_invites for each row execute function audit_tenant_security_change();
drop trigger if exists audit_business_offices on business_offices;
create trigger audit_business_offices after insert or update or delete on business_offices for each row execute function audit_tenant_security_change();
drop trigger if exists audit_business_logo on businesses;
create trigger audit_business_logo after update of logo_url on businesses for each row execute function audit_tenant_security_change();

revoke all on function create_proforma_for_office(uuid,uuid,uuid,jsonb,boolean,date,text,text,text,text) from public,anon;
revoke all on function update_proforma(uuid,uuid,uuid,jsonb,boolean,date,text,text,text,text) from public,anon;
revoke all on function delete_proforma(uuid,uuid) from public,anon;
revoke all on function confirm_proforma(uuid,uuid) from public,anon;
revoke all on function update_business_profile(uuid,text,text,text,text,text,text,text) from public,anon;
revoke all on function accept_business_invite(text) from public,anon;
revoke all on function set_member_role(uuid,uuid,text) from public,anon;
revoke all on function remove_business_member(uuid,uuid) from public,anon;
revoke all on function assign_member_office(uuid,uuid,uuid) from public,anon;
revoke all on function set_business_suspension(uuid,boolean) from public,anon;
revoke all on function create_business_for_current_user(text,text,text,text,text,currency_enum,boolean,text,text,text,text,text,text) from public,anon;
revoke all on function claim_legacy_business(uuid) from public,anon;
grant execute on function create_proforma_for_office(uuid,uuid,uuid,jsonb,boolean,date,text,text,text,text) to authenticated;
grant execute on function update_proforma(uuid,uuid,uuid,jsonb,boolean,date,text,text,text,text) to authenticated;
grant execute on function delete_proforma(uuid,uuid) to authenticated;
grant execute on function confirm_proforma(uuid,uuid) to authenticated;
grant execute on function update_business_profile(uuid,text,text,text,text,text,text,text) to authenticated;
grant execute on function accept_business_invite(text) to authenticated;
grant execute on function set_member_role(uuid,uuid,text) to authenticated;
grant execute on function remove_business_member(uuid,uuid) to authenticated;
grant execute on function assign_member_office(uuid,uuid,uuid) to authenticated;
grant execute on function set_business_suspension(uuid,boolean) to authenticated;
