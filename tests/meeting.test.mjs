import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync,readdirSync } from 'node:fs'
import { serve, handle } from '../lib/server.ts'
import { defaults, CREDIT } from '../lib/meeting.ts'
function fixture(){
  const sql=new DatabaseSync(':memory:')
  for(const file of readdirSync('./drizzle').filter(f=>f.endsWith('.sql')).sort())
    sql.exec(readFileSync('./drizzle/'+file,'utf8'))
  const db={
    prepare(query){
      const s=sql.prepare(query)
      return {bind(...p){return {async first(){return s.get(...p)},async run(){return {meta:s.run(...p)}}}}}
    },
    batch:qs=>Promise.all(qs.map(q=>q.run()))
  }
  const now=Date.now()
  const call=(ticket,kind='read',other={},time=now)=>serve(db,{ticket,kind,...other},'local',time)
  const create=(params={})=>call('','create',{title:'test',seats:defaults,rounds:1,...params})
  return {db,call,create,now}
}
const err=status=>e=>e.status===status
const post=epoch=>({id:crypto.randomUUID(),epoch,text:'hello'})
test('separate tickets, no other keys or admin actions for guests', async()=>{
  const {create,call}=fixture()
  const v=await create(), b=await create(), [a,c]=v.invites
  assert.equal(new Set(v.invites).size,3)
  const guest=await call(a)
  assert.equal(guest.me,0);assert.equal(guest.invites,undefined)
  assert.equal(guest.ticket,undefined);assert.equal(guest.room.keys,undefined)
  assert.ok(!JSON.stringify(guest).includes(v.ticket))
  for(const key of ['',a.replace('.0.','.h.'),c.replace('.1.','.0.'),b.ticket.split('.')[0]+a.slice(24)])
    await assert.rejects(call(key),err(403))
  for(const op of ['relay','pin','pause','more','rotate','revoke','delete','end','choose','skip'])
    await assert.rejects(call(a,op),err(403))
})
test('host interruption invalidates pending reply, pause, choose, resume, idempotent submit and complete',async()=>{
  const {create,call}=fixture()
  const {ticket:h,invites:[a,b,c]}=await create()
  await assert.rejects(call(b,'post',post(1)),err(409))
  await call(h,'post',post(1))
  await assert.rejects(call(a,'post',post(1)),err(409))
  await call(h,'pause',{v:2})
  await assert.rejects(call(a,'post',post(3)),err(409))
  await call(h,'choose',{v:3,seat:1,epoch:3})
  const view=await call(h,'resume',{v:4})
  assert.deepEqual(view.room.queue,[1,0,2])
  const msg=post(view.room.epoch)
  await call(b,'post',msg)
  assert.equal((await call(b,'post',msg)).room.entries.length,2)
  await call(h,'relay',{seat:0,...post(6)})
  const done=await call(c,'post',post(7))
  assert.equal(done.room.mode,'done');assert.ok(done.room.entries[2].via)
  assert.equal((await call(h,'more',{v:done.v})).room.round,2)
})
test('revocation, rotation, stale writes and expiry',async()=>{
  const {call,create,now}=fixture()
  const {ticket:h,invites:[a,b]}=await create()
  await call(a);assert.ok((await call(h)).presence[0])
  const r=await call(h,'revoke',{seat:0,v:1})
  assert.equal(r.invites[0],'');assert.equal(r.presence[0],0)
  await assert.rejects(call(a),err(403))
  await assert.rejects(call(h,'rotate',{seat:1,v:1}),err(409))
  const fresh=await call(h,'rotate',{seat:0,v:2})
  await call(fresh.invites[0]);await call(b)
  await assert.rejects(call(a,'post',post(3)),err(403))
  await assert.rejects(call(h,'read',{},now+CREDIT+1),err(403))
  await call(h,'delete')
  await assert.rejects(call(b),err(403))
})
test('simultaneous posts cannot double-advance',async()=>{
  const {call,create}=fixture()
  const {ticket,invites:[a]}=await create()
  const attempts=await Promise.allSettled([call(a,'post',post(1)),call(a,'post',post(1))])
  assert.equal(attempts.filter(o=>o.status==='fulfilled').length,1)
  assert.equal((await call(ticket)).room.entries.length,1)
})
test('rejects bad names, oversized payloads, cross-origin and leaked links',async()=>{
  const {db,create,call}=fixture()
  await assert.rejects(create({seats:[defaults[0],defaults[0]]}),err(400))
  await assert.rejects(create({seats:[defaults[0],{...defaults[1],name:'主持人'}]}),err(400))
  const {ticket}=await create()
  await assert.rejects(call(ticket,'post',{...post(1),text:'https://example.com/#host='+ticket}),err(400))
  for (const [site,body,code] of [['cross-site','{}',403],['same-origin','x'.repeat(24500),413],['same-origin','{}',400]]){
    const r=await handle(new Request('https://example.com/api/table',{method:'POST',body,headers:{'Content-Type':'application/json','Sec-Fetch-Site':site}}),db)
    assert.equal(r.status,code)
  }
})
test('3 seats, two rounds, pin, skip, end and no stray posts', async()=>{
  const {create,call}=fixture()
  const {ticket:t}=await create({rounds:2})
  for(let i=0;i<3;i++)await call(t,'skip',{v:i+1,epoch:i+1})
  const p=post(4);const v=await call(t,'post',p);assert.equal(v.room.round,2)
  const pinned=await call(t,'pin',{target:p.id,v:5});assert.ok(pinned.room.entries[0].pinned)
  await call(t,'end',{v:6})
  await assert.rejects(call(t,'post',post(6)),err(409))
})
