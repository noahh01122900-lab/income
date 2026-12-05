-- Row Level Security test: proves one shop can never see or change another shop's data.
--
-- How to run: Supabase → SQL Editor → paste this whole file → Run.
-- It works inside a transaction and ROLLS BACK at the end, so nothing is kept.
-- Success: the result shows "ALL RLS TESTS PASSED".
-- Failure: the editor shows an error starting with "FAIL:".

begin;

-- Two fake users, A and B.
insert into auth.users (id, aud, role, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'rls-test-a@example.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'rls-test-b@example.invalid');

-- ============ act as user A ============
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

insert into public.shops (id, owner_id, name)
values ('5a5a5a5a-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000001', 'Shop A');

insert into public.entries (id, shop_id, work_date, kind, name, price)
values ('e0000000-0000-4000-8000-00000000000a', '5a5a5a5a-0000-4000-8000-00000000000a', '2026-12-05', 'repair', 'job of A', 10000);

do $$
begin
  if (select count(*) from public.shops) <> 1 then raise exception 'FAIL: A should see exactly 1 shop'; end if;
  if (select count(*) from public.entries) <> 1 then raise exception 'FAIL: A should see exactly 1 entry'; end if;
  -- A cannot create a second shop (owner_id is unique)
  begin
    insert into public.shops (owner_id, name) values ('aaaaaaaa-0000-4000-8000-000000000001', 'A2');
    raise exception 'FAIL: A created a second shop';
  exception when unique_violation then null;
  end;
  -- A cannot create a shop owned by B
  begin
    insert into public.shops (owner_id, name) values ('bbbbbbbb-0000-4000-8000-000000000002', 'fake B');
    raise exception 'FAIL: A created a shop for B';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ============ act as user B ============
reset role;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

insert into public.shops (id, owner_id, name)
values ('5b5b5b5b-0000-4000-8000-00000000000b', 'bbbbbbbb-0000-4000-8000-000000000002', 'Shop B');

insert into public.entries (id, shop_id, work_date, kind, name, price)
values ('e0000000-0000-4000-8000-00000000000b', '5b5b5b5b-0000-4000-8000-00000000000b', '2026-12-05', 'sale', 'job of B', 5000);

do $$
declare n int;
begin
  -- B sees only B's shop and B's entry
  if (select count(*) from public.shops) <> 1 then raise exception 'FAIL: B sees % shops', (select count(*) from public.shops); end if;
  if exists (select 1 from public.shops where name = 'Shop A') then raise exception 'FAIL: B can read shop A'; end if;
  if (select count(*) from public.entries) <> 1 then raise exception 'FAIL: B sees % entries', (select count(*) from public.entries); end if;
  if exists (select 1 from public.entries where shop_id = '5a5a5a5a-0000-4000-8000-00000000000a') then
    raise exception 'FAIL: B can read entries of shop A';
  end if;

  -- B cannot add an entry to shop A
  begin
    insert into public.entries (shop_id, work_date, kind, name, price)
    values ('5a5a5a5a-0000-4000-8000-00000000000a', '2026-12-05', 'repair', 'sneaky', 1);
    raise exception 'FAIL: B inserted an entry into shop A';
  exception when insufficient_privilege then null;
  end;

  -- B cannot update or delete A's entry (0 rows affected)
  update public.entries set price = 0 where id = 'e0000000-0000-4000-8000-00000000000a';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B updated an entry of shop A'; end if;

  delete from public.entries where id = 'e0000000-0000-4000-8000-00000000000a';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B deleted an entry of shop A'; end if;

  -- B cannot rename or delete shop A
  update public.shops set name = 'hacked' where id = '5a5a5a5a-0000-4000-8000-00000000000a';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B updated shop A'; end if;

  delete from public.shops where id = '5a5a5a5a-0000-4000-8000-00000000000a';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B deleted shop A'; end if;

  -- B cannot move its own entry into shop A
  begin
    update public.entries set shop_id = '5a5a5a5a-0000-4000-8000-00000000000a'
    where id = 'e0000000-0000-4000-8000-00000000000b';
    raise exception 'FAIL: B moved an entry into shop A';
  exception when insufficient_privilege then null;
  end;

  -- B cannot hand its shop to A
  begin
    update public.shops set owner_id = 'aaaaaaaa-0000-4000-8000-000000000001'
    where id = '5b5b5b5b-0000-4000-8000-00000000000b';
    raise exception 'FAIL: B changed the owner of its shop';
  exception when insufficient_privilege then null;
  end;

  -- An upsert on A's entry id must not overwrite A's row
  begin
    insert into public.entries (id, shop_id, work_date, kind, name, price)
    values ('e0000000-0000-4000-8000-00000000000a', '5b5b5b5b-0000-4000-8000-00000000000b', '2026-12-05', 'repair', 'overwrite', 1)
    on conflict (id) do update set name = excluded.name;
    raise exception 'FAIL: B upserted over an entry of shop A';
  exception when insufficient_privilege or unique_violation then null;
  end;

  -- Data checks still apply
  begin
    insert into public.entries (shop_id, work_date, kind, name, price)
    values ('5b5b5b5b-0000-4000-8000-00000000000b', '2026-12-05', 'repair', 'bad', -1);
    raise exception 'FAIL: negative price accepted';
  exception when check_violation then null;
  end;
end $$;

-- ============ logged-out visitor ============
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

do $$
begin
  begin
    perform 1 from public.entries;
    raise exception 'FAIL: anon can read entries';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.shops;
    raise exception 'FAIL: anon can read shops';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ============ A's data is untouched ============
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

do $$
begin
  if (select name from public.shops) <> 'Shop A' then raise exception 'FAIL: shop A was changed'; end if;
  if (select price from public.entries where id = 'e0000000-0000-4000-8000-00000000000a') <> 10000 then
    raise exception 'FAIL: entry of A was changed';
  end if;
  if (select count(*) from public.entries) <> 1 then raise exception 'FAIL: A sees B''s entry'; end if;
end $$;

reset role;
rollback;

select 'ALL RLS TESTS PASSED' as result;
