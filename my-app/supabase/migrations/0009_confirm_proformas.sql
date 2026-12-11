-- Allow pending proformas to be explicitly confirmed.
create or replace function confirm_proforma(p_business_id uuid, p_document_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_number text;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not is_business_member(p_business_id) then
    raise exception 'Business not found or access denied';
  end if;

  update documents
  set status = 'accepted', accepted_at = now()
  where id = p_document_id
    and business_id = p_business_id
    and status in ('draft', 'sent', 'viewed')
  returning number into v_number;

  if not found then
    if exists (select 1 from documents where id = p_document_id and business_id = p_business_id) then
      raise exception 'Only pending proformas can be confirmed';
    end if;
    return false;
  end if;

  insert into activity_log (document_id, action, metadata)
  values (p_document_id, 'confirmed', jsonb_build_object('number', v_number));
  return true;
end;
$$;

revoke all on function confirm_proforma(uuid, uuid) from public, anon;
grant execute on function confirm_proforma(uuid, uuid) to authenticated, service_role;
