-- Create a numbered draft and all of its lines in one transaction.
-- The counter row is transactional, so a failed document insert does not consume a number.

alter table documents drop constraint if exists documents_number_key;
alter table documents add column if not exists vehicle text;
alter table documents add column if not exists registration_number text;
alter table documents add column if not exists mileage text;
create unique index if not exists documents_business_number_key
  on documents (business_id, number);

create table if not exists document_number_counters (
  business_id uuid not null references businesses(id) on delete cascade,
  document_year integer not null,
  last_number integer not null default 0,
  primary key (business_id, document_year)
);
alter table document_number_counters enable row level security;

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
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year integer := extract(year from current_date)::integer;
  v_next integer;
  v_number text;
  v_document_id uuid := gen_random_uuid();
  v_subtotal numeric(15,2);
  v_vat numeric(15,2);
  v_total numeric(15,2);
begin
  if auth.uid() is null or not exists (
    select 1 from businesses b where b.id = p_business_id and b.user_id = auth.uid()
  ) then
    raise exception 'Business not found or access denied';
  end if;
  if not exists (select 1 from clients c where c.id = p_client_id and c.business_id = p_business_id) then
    raise exception 'Client not found';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Add at least one line item';
  end if;
  if p_valid_until is null or p_valid_until < current_date then
    raise exception 'Validity date must be today or later';
  end if;

  select round(coalesce(sum(x.quantity * x.unit_price), 0), 2)
    into v_subtotal
    from jsonb_to_recordset(p_lines) as x(quantity numeric, unit_price numeric);
  if exists (
    select 1 from jsonb_to_recordset(p_lines) as x(quantity numeric, unit_price numeric)
    where x.quantity <= 0 or x.unit_price < 0
  ) then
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

  insert into documents (
    id, business_id, client_id, number, status, currency, exchange_rate,
    subtotal, vat_amount, total, vat_enabled, valid_until, notes, vehicle, registration_number, mileage
  ) values (
    v_document_id, p_business_id, p_client_id, v_number, 'draft', 'UGX', 1,
    v_subtotal, v_vat, v_total, p_vat_enabled, p_valid_until::timestamptz, nullif(trim(p_notes), ''),
    nullif(trim(p_vehicle), ''), nullif(trim(p_registration_number), ''), nullif(trim(p_mileage), '')
  );

  insert into document_lines (document_id, item_id, description, hs_code, quantity, unit_price, line_total, "order")
  select v_document_id, x.item_id, trim(x.description), nullif(trim(x.hs_code), ''),
         x.quantity, x.unit_price, round(x.quantity * x.unit_price, 2), x.line_order
  from jsonb_to_recordset(p_lines) as x(
    item_id uuid, description text, hs_code text, quantity numeric, unit_price numeric, line_order integer
  )
  order by x.line_order;

  if exists (
    select 1 from document_lines dl
    where dl.document_id = v_document_id and dl.item_id is not null
      and not exists (select 1 from items i where i.id = dl.item_id and i.business_id = p_business_id)
  ) then
    raise exception 'Product not found';
  end if;

  insert into activity_log (document_id, action, metadata)
  values (v_document_id, 'created', jsonb_build_object('number', v_number));

  return query select v_document_id, v_number, v_subtotal, v_vat, v_total;
end;
$$;

revoke all on function create_proforma(uuid, uuid, jsonb, boolean, date, text, text, text, text) from public;
grant execute on function create_proforma(uuid, uuid, jsonb, boolean, date, text, text, text, text) to authenticated;
