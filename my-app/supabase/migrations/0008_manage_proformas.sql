-- Add transactional proforma updates and safe hard deletion.
-- Lines, activity records, and the document are changed atomically.

create or replace function update_proforma(
  p_business_id uuid,
  p_document_id uuid,
  p_client_id uuid,
  p_lines jsonb,
  p_vat_enabled boolean,
  p_valid_until date,
  p_notes text default null,
  p_vehicle text default null,
  p_registration_number text default null,
  p_mileage text default null
)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_subtotal numeric(15,2);
  v_vat numeric(15,2);
  v_total numeric(15,2);
begin
  if coalesce(auth.role(), '') <> 'service_role' and not is_business_member(p_business_id) then
    raise exception 'Business not found or access denied';
  end if;
  if not exists (select 1 from businesses b where b.id = p_business_id) then
    raise exception 'Business not found or access denied';
  end if;
  perform 1 from documents d where d.id = p_document_id and d.business_id = p_business_id for update;
  if not found then raise exception 'Proforma not found'; end if;
  if not exists (select 1 from clients c where c.id = p_client_id and c.business_id = p_business_id) then
    raise exception 'Customer not found';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Add at least one line item';
  end if;
  if p_valid_until is null or p_valid_until < current_date then
    raise exception 'Validity date must be today or later';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_lines) as x(description text, quantity numeric, unit_price numeric)
    where nullif(trim(x.description), '') is null or x.quantity is null or x.quantity <= 0
      or x.unit_price is null or x.unit_price < 0
  ) then
    raise exception 'Check descriptions, quantities and prices on all line items';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_lines) as x(item_id uuid)
    where x.item_id is not null and not exists (
      select 1 from items i where i.id = x.item_id and i.business_id = p_business_id
    )
  ) then
    raise exception 'Saved product not found';
  end if;

  select round(coalesce(sum(x.quantity * x.unit_price), 0), 2) into v_subtotal
  from jsonb_to_recordset(p_lines) as x(quantity numeric, unit_price numeric);
  v_vat := case when p_vat_enabled then round(v_subtotal * 0.18, 2) else 0 end;
  v_total := v_subtotal + v_vat;

  update documents set
    client_id = p_client_id,
    subtotal = v_subtotal,
    vat_amount = v_vat,
    total = v_total,
    vat_enabled = p_vat_enabled,
    valid_until = p_valid_until::timestamptz,
    notes = nullif(trim(p_notes), ''),
    vehicle = nullif(trim(p_vehicle), ''),
    registration_number = nullif(trim(p_registration_number), ''),
    mileage = nullif(trim(p_mileage), '')
  where id = p_document_id and business_id = p_business_id;

  delete from document_lines where document_id = p_document_id;
  insert into document_lines (document_id, item_id, description, hs_code, quantity, unit_price, line_total, "order")
  select p_document_id, x.item_id, trim(x.description), nullif(trim(x.hs_code), ''),
    x.quantity, x.unit_price, round(x.quantity * x.unit_price, 2), x.line_order
  from jsonb_to_recordset(p_lines) as x(item_id uuid, description text, hs_code text,
    quantity numeric, unit_price numeric, line_order integer)
  order by x.line_order;

  insert into activity_log (document_id, action, metadata)
  values (p_document_id, 'updated', jsonb_build_object('number', (select number from documents where id = p_document_id)));
end;
$$;

-- A deleted proforma owns its line items and history; keep hard deletion atomic.
alter table activity_log drop constraint if exists activity_log_document_id_fkey;
alter table activity_log add constraint activity_log_document_id_fkey
  foreign key (document_id) references documents(id) on delete cascade;

create or replace function delete_proforma(p_business_id uuid, p_document_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_deleted_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not is_business_member(p_business_id) then
    raise exception 'Business not found or access denied';
  end if;
  delete from documents
  where id = p_document_id and business_id = p_business_id
  returning id into v_deleted_id;
  return v_deleted_id is not null;
end;
$$;

revoke all on function update_proforma(uuid, uuid, uuid, jsonb, boolean, date, text, text, text, text) from public, anon;
revoke all on function delete_proforma(uuid, uuid) from public, anon;
grant execute on function update_proforma(uuid, uuid, uuid, jsonb, boolean, date, text, text, text, text) to authenticated, service_role;
grant execute on function delete_proforma(uuid, uuid) to authenticated, service_role;
