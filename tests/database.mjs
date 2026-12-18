import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'

const rafi = '11111111-1111-4111-8111-111111111111'
const amira = '22222222-2222-4222-8222-222222222222'
const outsider = '33333333-3333-4333-8333-333333333333'
const offer = '44444444-4444-4444-8444-444444444444'
const unverified = '55555555-5555-4555-8555-555555555555'
const group = '66666666-6666-4666-8666-666666666666'

test('pilot schema denies anonymous and cross-user access, gates admission and locks offer allocation', async () => {
  const db = new PGlite()
  try {
    // Stand in for the roles and functions supplied by Supabase Auth.
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated;
    `)
    await db.exec(await readFile('supabase/migrations/202612180001_pilot.sql','utf8'))
    await db.exec(await readFile('supabase/migrations/202612180002_groups.sql','utf8'))
    await db.exec(await readFile('supabase/seed.sql','utf8'))
    await db.exec(`
      insert into auth.users values
        ('${rafi}','rafi@gre.ac.uk',now()),('${amira}','amira@gre.ac.uk',now()),
        ('${outsider}','other@example.test',now()),('${unverified}','untested@gre.ac.uk',null);
      insert into public.profiles values
        ('${rafi}','greenwich','Rafi',true,false),('${amira}','greenwich','Amira',true,false),
        ('${outsider}','greenwich','Other',true,false),('${unverified}','greenwich','Untested',true,false);
      insert into public.timetables (owner,title,starts,ends) values
        ('${rafi}','Private lecture',now(),now()+interval '1 hour'),
        ('${amira}','Private lab',now(),now()+interval '1 hour');
      insert into public.activities (id,owner,campus,facility,title,description,kind,expires,duration,capacity,minimum,stock)
      values ('${offer}','${rafi}','greenwich','library','Fruit','Meet at the entrance','giveaway',now()+interval '1 hour',5,1,1,1);
      insert into public.activities (id,owner,campus,facility,title,description,kind,expires,duration,capacity,minimum)
      values ('${group}','${rafi}','greenwich','library','Study','Meet at the entrance','study',now()+interval '1 hour',25,2,2);
      set role anon;
    `)
    assert.equal((await db.query('select * from public.facilities')).rows.length,4)
    await assert.rejects(db.query('select * from public.timetables'),/permission denied/)
    await assert.rejects(db.query('select public.reserve_offer($1)',[offer]),/permission denied/)
    await db.exec('reset role; set role authenticated')
    async function become(user) { await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]) }
    async function campus() { return (await db.query('select public.pilot_campus() as campus')).rows[0].campus }
    for (const denied of [outsider,unverified]) {
      await become(denied)
      assert.equal(await campus(),null)
      assert.equal((await db.query('select * from public.activities')).rows.length,0)
      await assert.rejects(db.query('select public.reserve_offer($1)',[offer]),/Offer unavailable/)
    }
    await become(rafi)
    assert.equal(await campus(),'greenwich')
    assert.deepEqual((await db.query('select title from public.timetables')).rows,[{title:'Private lecture'}])
    await assert.rejects(db.query("update public.profiles set moderator=true"),/permission denied/)
    await db.query('select public.reserve_offer($1)',[offer])
    await become(amira)
    assert.deepEqual((await db.query('select title from public.timetables')).rows,[{title:'Private lab'}])
    assert.equal((await db.query('select * from public.reservations')).rows.length,0)
    await assert.rejects(db.query('select public.reserve_offer($1)',[offer]),/Offer unavailable/)
    await db.exec("reset role; update public.reservations set until_at=now()-interval '1 minute'; set role authenticated")
    await db.query('select public.reserve_offer($1)',[offer])
    assert.equal((await db.query('select member from public.reservations')).rows[0].member,amira)
    await db.query('select public.set_participation($1,true)',[group])
    assert.equal((await db.query('select * from public.conversations')).rows.length,0)
    await become(rafi)
    await db.query('select public.set_participation($1,true)',[group])
    await db.query('select public.set_participation($1,true)',[group])
    const {id:conversation}=(await db.query('select id from public.conversations')).rows[0]
    await db.query('select public.send_group_message($1,$2)',[conversation,'I brought the notes.'])
    await become(amira)
    assert.equal((await db.query('select body from public.messages')).rows[0].body,'I brought the notes.')
    await db.query('insert into public.blocks values ($1,$2)',[amira,rafi])
    assert.equal((await db.query('select body from public.messages')).rows.length,0)
    await db.query('select public.set_participation($1,false)',[group])
    await assert.rejects(db.query('select public.send_group_message($1,$2)',[conversation,'A late message']),/Chat unavailable/)
    await become(rafi)
    assert.equal((await db.query('select * from public.conversations')).rows.length,0)
  } finally { await db.close() }
})
