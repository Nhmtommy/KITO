-- Workers can create company customers for their assigned office's proformas.
-- Customer records are already visible to company members; deletes remain
-- restricted to company owners and managers.
drop policy if exists clients_insert on public.clients;
create policy clients_insert on public.clients
  for insert to authenticated
  with check (is_business_member(business_id));
