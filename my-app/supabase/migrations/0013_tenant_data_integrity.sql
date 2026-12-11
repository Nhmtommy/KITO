-- Tenant isolation is enforced at the row level and again by relational constraints.
-- These composite keys prevent a document from linking to another company's customer
-- or a line item from referencing another company's catalog item.

create unique index if not exists clients_business_id_id_key on clients(business_id,id);
create unique index if not exists items_business_id_id_key on items(business_id,id);
create unique index if not exists documents_business_id_id_key on documents(business_id,id);

-- Stamp each line with the tenant of its parent document, including writes made
-- through the transactional proforma RPCs.
alter table document_lines add column if not exists business_id uuid;
update document_lines dl
set business_id=d.business_id
from documents d
where d.id=dl.document_id and dl.business_id is distinct from d.business_id;

create or replace function set_document_line_business_id()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  select d.business_id into new.business_id
  from documents d
  where d.id=new.document_id;
  if new.business_id is null then
    raise exception 'Parent document not found';
  end if;
  return new;
end; $$;

drop trigger if exists document_lines_set_business_id on document_lines;
create trigger document_lines_set_business_id
before insert or update of document_id on document_lines
for each row execute function set_document_line_business_id();

alter table document_lines alter column business_id set not null;

do $$ begin
  if not exists (select 1 from pg_constraint where conname='documents_business_client_fkey' and conrelid='documents'::regclass) then
    alter table documents add constraint documents_business_client_fkey
      foreign key (business_id,client_id) references clients(business_id,id);
  end if;
  if not exists (select 1 from pg_constraint where conname='document_lines_business_document_fkey' and conrelid='document_lines'::regclass) then
    alter table document_lines add constraint document_lines_business_document_fkey
      foreign key (business_id,document_id) references documents(business_id,id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname='document_lines_business_item_fkey' and conrelid='document_lines'::regclass) then
    alter table document_lines add constraint document_lines_business_item_fkey
      foreign key (business_id,item_id) references items(business_id,id);
  end if;
end $$;

revoke all on function set_document_line_business_id() from public,anon,authenticated;

