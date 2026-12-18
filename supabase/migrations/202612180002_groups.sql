begin;
create function public.is_group_member(target uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select from public.activities a
    join public.participants p on p.activity=a.id and p.member=auth.uid()
    where a.id=target and a.campus=public.pilot_campus()
      and not a.cancelled and a.expires>now()
      and (select count(*) from public.participants roster where roster.activity=a.id)>=a.minimum
  )
$$;
revoke all on function public.is_group_member(uuid) from public;
grant execute on function public.is_group_member(uuid) to authenticated;

create function public.set_participation(target uuid, joining boolean) returns text
language plpgsql security definer set search_path='' as $$
declare
  post public.activities;
  actor uuid=auth.uid();
  count_before integer;
  count_after integer;
  promoted uuid;
  result text;
begin
  select * into post from public.activities
  where id=target and campus=public.pilot_campus() and kind in ('activity','study','teammate','help')
  for update;
  if not found or post.cancelled or post.expires<=clock_timestamp() then raise exception 'Activity unavailable'; end if;
  select count(*) into count_before from public.participants where activity=target;
  if joining then
    if exists (select from public.blocks b where (b.owner=post.owner and b.blocked=actor) or (b.owner=actor and b.blocked=post.owner)) then
      raise exception 'Activity unavailable';
    end if;
    if exists (select from public.participants where activity=target and member=actor) then return 'joined'; end if;
    if count_before>=post.capacity then
      insert into public.waitlists(activity,member) values(target,actor) on conflict do nothing;
      return 'waitlisted';
    end if;
    delete from public.waitlists where activity=target and member=actor;
    insert into public.participants(activity,member) values(target,actor);
    result='joined';
  else
    delete from public.waitlists where activity=target and member=actor;
    delete from public.participants where activity=target and member=actor;
    if found then
      select w.member into promoted
      from public.waitlists w join public.profiles p on p.id=w.member and p.campus=post.campus
      join auth.users u on u.id=p.id and u.email_confirmed_at is not null
      join public.campuses c on c.id=p.campus
      join public.domains d on d.university=c.university and d.domain=split_part(lower(u.email),'@',2)
      where w.activity=target and p.approved_adult
        and not exists (select from public.blocks b where (b.owner=post.owner and b.blocked=w.member) or (b.owner=w.member and b.blocked=post.owner))
      order by w.joined_at,w.member limit 1;
      if promoted is not null then
        delete from public.waitlists where activity=target and member=promoted;
        insert into public.participants(activity,member) values(target,promoted);
        insert into public.notifications(recipient,body) values(promoted,post.title||': a place opened.');
      end if;
    end if;
    result='left';
  end if;
  select count(*) into count_after from public.participants where activity=target;
  if count_before<post.minimum and count_after>=post.minimum then
    insert into public.conversations(activity) values(target) on conflict(activity) do nothing;
    insert into public.notifications(recipient,body)
    select member,post.title||' is confirmed.' from public.participants where activity=target;
  elsif count_before>=post.minimum and count_after<post.minimum then
    insert into public.notifications(recipient,body)
    select member,post.title||' needs another participant.' from public.participants where activity=target;
  end if;
  return result;
end;
$$;
revoke all on function public.set_participation(uuid,boolean) from public;
grant execute on function public.set_participation(uuid,boolean) to authenticated;

create function public.can_read_author(author_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select not exists (
    select from public.blocks b where (b.owner=auth.uid() and b.blocked=author_id) or (b.owner=author_id and b.blocked=auth.uid())
  )
$$;
revoke all on function public.can_read_author(uuid) from public;
grant execute on function public.can_read_author(uuid) to authenticated;
grant select on public.conversations,public.messages to authenticated;
create policy confirmed_conversations on public.conversations for select to authenticated using (public.is_group_member(activity));
create policy group_messages on public.messages for select to authenticated using (
  exists (select from public.conversations c where c.id=conversation) and public.can_read_author(author)
);

create function public.send_group_message(target uuid, content text) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  message_id uuid;
  actor uuid=auth.uid();
  group_activity uuid;
begin
  select c.activity into group_activity from public.conversations c where c.id=target;
  perform 1 from public.activities where id=group_activity for update;
  if not public.is_group_member(group_activity) then
    raise exception 'Chat unavailable';
  end if;
  if content is null or char_length(btrim(content)) not between 1 and 500 then raise exception 'Invalid message'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
  if (select count(*) from public.messages where author=actor and created_at>clock_timestamp()-interval '1 minute')>=12 then
    raise exception 'Message rate limit reached';
  end if;
  insert into public.messages(conversation,author,body) values(target,actor,btrim(content)) returning id into message_id;
  return message_id;
end;
$$;
revoke all on function public.send_group_message(uuid,text) from public;
grant execute on function public.send_group_message(uuid,text) to authenticated;
create index on public.messages(author,created_at);
commit;
