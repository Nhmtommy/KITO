-- Protect platform administrators from being locked out through company suspension.
-- Also prevent an administrator from suspending a company they belong to.
create or replace function set_business_suspension(p_business_id uuid,p_suspended boolean)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_platform_admin() then raise exception 'Platform administrator access required'; end if;
  if p_suspended and exists (
    select 1 from business_members m
    join platform_admins p on p.user_id=m.user_id
    where m.business_id=p_business_id
  ) then
    raise exception 'A company with a platform administrator cannot be suspended';
  end if;
  if p_suspended and exists (
    select 1 from businesses b
    join platform_admins p on p.user_id=b.user_id
    where b.id=p_business_id
  ) then
    raise exception 'A company owned by a platform administrator cannot be suspended';
  end if;
  if p_suspended and exists (
    select 1 from business_members m
    where m.business_id=p_business_id and m.user_id=auth.uid()
  ) then
    raise exception 'You cannot suspend a company you belong to';
  end if;
  update businesses set suspended_at=case when p_suspended then now() else null end where id=p_business_id;
  if not found then raise exception 'Company not found'; end if;
  insert into security_audit_log(actor_id,business_id,action,details)
    values(auth.uid(),p_business_id,case when p_suspended then 'company_suspended' else 'company_reactivated' end,'{}'::jsonb);
end; $$;

