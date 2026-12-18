begin;
create table public.universities (id text primary key, name text not null);
create table public.domains (domain text primary key, university text not null references public.universities);
create table public.campuses (id text primary key, university text not null references public.universities, name text not null, timezone text not null);
create table public.facilities (id text primary key, campus text not null references public.campuses, name text not null, source_url text);
create table public.profiles (
  id uuid primary key references auth.users on delete cascade, campus text not null references public.campuses,
  display_name text not null check (char_length(display_name) between 1 and 50),
  approved_adult boolean not null default false, moderator boolean not null default false
);
create table public.preferences (owner uuid primary key references public.profiles on delete cascade, settings jsonb not null default '{}');
create table public.timetables (
  id uuid primary key default gen_random_uuid(), owner uuid not null references public.profiles on delete cascade,
  title text not null check (char_length(title) between 1 and 90), starts timestamptz not null, ends timestamptz not null check (ends>starts),
  facility text references public.facilities, source_uid text, unique (owner,source_uid,starts)
);
create table public.activities (
  id uuid primary key default gen_random_uuid(), owner uuid not null references public.profiles on delete cascade,
  campus text not null references public.campuses, facility text not null references public.facilities,
  title text not null check (char_length(title) between 1 and 90), description text not null check (char_length(description) between 1 and 500),
  kind text not null check (kind in ('activity','study','teammate','help','lending','giveaway','campus')),
  starts timestamptz, expires timestamptz not null, cancelled boolean not null default false,
  duration integer not null check (duration between 1 and 240), capacity integer not null check (capacity between 1 and 100),
  minimum integer not null check (minimum between 1 and capacity), stock integer check (stock between 0 and capacity)
);
create table public.participants (activity uuid references public.activities on delete cascade, member uuid references public.profiles on delete cascade, primary key(activity,member));
create table public.waitlists (
  activity uuid references public.activities on delete cascade, member uuid references public.profiles on delete cascade,
  joined_at timestamptz not null default now(), primary key(activity,member)
);
create table public.reports (
  id uuid primary key default gen_random_uuid(), reporter uuid not null references public.profiles on delete cascade,
  facility text not null references public.facilities, title text not null check (char_length(title) between 1 and 100),
  created_at timestamptz not null default now(), expires timestamptz not null default (now()+interval '60 minutes')
);
create table public.votes (report uuid references public.reports on delete cascade, voter uuid references public.profiles on delete cascade, confirmed boolean not null, primary key(report,voter));
create table public.borrowing (
  id uuid primary key default gen_random_uuid(), requester uuid not null references public.profiles on delete cascade,
  lender uuid references public.profiles on delete cascade, item text not null check (char_length(item) between 1 and 90),
  campus text not null references public.campuses, state text not null default 'requested'
    check (state in ('requested','offered','accepted','collected','returned','completed')),
  starts timestamptz not null, ends timestamptz not null check(ends>starts), handover_hash text, check (requester<>lender)
);
create table public.reservations (
  activity uuid references public.activities on delete cascade, member uuid references public.profiles on delete cascade,
  until_at timestamptz not null, collected boolean not null default false, primary key(activity,member)
);
create table public.availability (
  owner uuid primary key references public.profiles on delete cascade, starts timestamptz not null,
  ends timestamptz not null check(ends>starts), opted_in boolean not null default false
);
create table public.conversations (id uuid primary key default gen_random_uuid(), activity uuid unique references public.activities on delete cascade);
create table public.messages (
  id uuid primary key default gen_random_uuid(), conversation uuid not null references public.conversations on delete cascade,
  author uuid not null references public.profiles on delete cascade, body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), recipient uuid not null references public.profiles on delete cascade,
  body text not null, created_at timestamptz not null default now()
);
create table public.blocks (owner uuid references public.profiles on delete cascade, blocked uuid references public.profiles on delete cascade, primary key(owner,blocked), check(owner<>blocked));
create table public.moderation (
  id uuid primary key default gen_random_uuid(), reporter uuid references public.profiles on delete set null,
  target uuid not null, reason text not null check (char_length(reason) between 1 and 500), resolved_at timestamptz
);
create index on public.activities (campus,expires);
create index on public.reports (facility,expires);
create index on public.messages (conversation,created_at);
create index on public.reservations (until_at) where not collected;
create index on public.waitlists (activity,joined_at,member);
create index on public.notifications (recipient,created_at);

create function public.pilot_campus() returns text language sql stable security definer set search_path = ''
as $$
  select p.campus from public.profiles p
  join auth.users u on u.id=p.id
  join public.campuses c on c.id=p.campus
  join public.domains d on d.university=c.university and d.domain=split_part(lower(u.email),'@',2)
  where p.id=auth.uid() and p.approved_adult and u.email_confirmed_at is not null
$$;
revoke all on function public.pilot_campus() from public;
grant execute on function public.pilot_campus() to authenticated;

do $$
declare name text;
begin
  foreach name in array array['universities','domains','campuses','facilities','profiles','preferences','timetables','activities','participants','waitlists','reports','votes','borrowing','reservations','availability','conversations','messages','notifications','blocks','moderation'] loop
    execute format('alter table public.%I enable row level security',name);
    execute format('revoke all on public.%I from anon,authenticated',name);
  end loop;
end $$;
grant select on public.campuses,public.facilities to anon,authenticated;
create policy campus_reference on public.campuses for select using (true);
create policy facility_reference on public.facilities for select using (true);
grant select on public.profiles,public.notifications,public.reservations,public.activities to authenticated;
create policy own_profile on public.profiles for select to authenticated using (id=auth.uid());
create policy own_notifications on public.notifications for select to authenticated using (recipient=auth.uid() and public.pilot_campus() is not null);
create policy own_reservations on public.reservations for select to authenticated using (member=auth.uid() and public.pilot_campus() is not null);
create policy campus_activities on public.activities for select to authenticated using (campus=public.pilot_campus() and not cancelled and expires>now());
grant select,insert,update,delete on public.preferences,public.timetables,public.blocks,public.availability to authenticated;
create policy own_preferences on public.preferences to authenticated using (owner=auth.uid() and public.pilot_campus() is not null) with check (owner=auth.uid() and public.pilot_campus() is not null);
create policy own_timetable on public.timetables to authenticated using (owner=auth.uid() and public.pilot_campus() is not null) with check (owner=auth.uid() and public.pilot_campus() is not null);
create policy own_blocks on public.blocks to authenticated using (owner=auth.uid() and public.pilot_campus() is not null) with check (owner=auth.uid() and public.pilot_campus() is not null);
create policy own_availability on public.availability to authenticated using (owner=auth.uid() and public.pilot_campus() is not null) with check (owner=auth.uid() and public.pilot_campus() is not null);

create function public.reserve_offer(offer_id uuid) returns timestamptz
language plpgsql security definer set search_path='' as $$
declare offer public.activities; expired_count integer; deadline timestamptz;
begin
  select * into offer from public.activities
    where id=offer_id and campus=public.pilot_campus() and kind='giveaway' for update;
  if not found or offer.cancelled or offer.expires<=clock_timestamp() then raise exception 'Offer unavailable'; end if;
  delete from public.reservations where activity=offer_id and until_at<=clock_timestamp() and not collected;
  get diagnostics expired_count=row_count;
  if offer.stock is null or offer.stock+expired_count<1 then raise exception 'Offer unavailable'; end if;
  deadline=least(offer.expires,clock_timestamp()+interval '15 minutes');
  insert into public.reservations(activity,member,until_at) values(offer_id,auth.uid(),deadline);
  update public.activities set stock=offer.stock+expired_count-1 where id=offer_id;
  return deadline;
end;
$$;
revoke all on function public.reserve_offer(uuid) from public;
grant execute on function public.reserve_offer(uuid) to authenticated;
commit;
