import {denied,derive,equal,fresh,hash,random,type Auth} from './credentials.ts'
import {check,clean,defaults,grokSeat,isGrok,host,Problem,validSeat,type Seat} from './meeting.ts'
import {cadenceOptions,teamPattern,type Brief,type Heartbeat,type Hub,type HubOp,type RoomCard} from './hub.ts'

type Roster={title:string;seats:Seat[];keys:Auth[];cadence:number;generation:number[]}
type TeamRow={id:string;admin:string;state:string;version:number;presence:string}
export type Access={id:string;me:number;pass:string;state:Roster;version:number;presence:Record<number,Heartbeat>}
const stale='團隊設定已更新，請重新整理後再試。'

export async function checkLimit(db:D1Database,ip:string,now:number){
  const hour=Math.floor(now/3600000)
  const bucket=await hash('create/'+ip+'/'+hour)
  const count=await db.prepare('INSERT INTO creation_limits (bucket,n,until) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1 RETURNING n').bind(bucket,(hour+1)*3600000).first<{n:number}>()
  check(count&&count.n<=40,'建立過於頻繁，請稍後再試。',429)
}
export async function authorizeTeam(db:D1Database,t:string):Promise<Access>{
  const token=teamPattern.exec(t)
  check(token,denied,403)
  const [,id,role,pass]=token,me=role==='t'?host:Number(role.slice(1))
  const row=await db.prepare('SELECT * FROM teams WHERE id=?').bind(id).first<TeamRow>()
  check(row,denied,403)
  const state:Roster=JSON.parse(row.state)
  const digest=me===host?row.admin:state.keys[me]?.digest
  check(digest&&equal(await hash(pass),digest)&&(me===host||state.seats[me].enabled),denied,403)
  return {id,me,pass,state,version:row.version,presence:JSON.parse(row.presence)}
}
async function listRooms(db:D1Database,a:Access,now:number){
  const records=await db.prepare("SELECT id,version,expires,json_extract(state,'$.brief') AS brief FROM rooms WHERE team_id=? AND expires>? ORDER BY expires ASC LIMIT 24").bind(a.id,now)
    .all<{id:string;version:number;expires:number;brief:string}>()
  return records.results.flatMap(({id,version,expires,brief}):RoomCard[]=>{
    const b:Brief=JSON.parse(brief),i=a.me
    // Appending a seat only grants access to rooms created with that seat.
    if(i>=b.seen.length)return []
    const seen=b.seen.map((n,j)=>b.generations[j]===a.state.generation[j]?n:0)
    const waiting=seen.flatMap((rev,j)=>a.state.seats[j].enabled&&rev<b.revision&&(i===host||i===j)?[j]:[])
    return [{id,v:version,expires,updated:b.updated,title:b.title,topic:b.topic,mode:b.mode,started:b.started,
      turn:b.queue.find(j=>a.state.seats[j].enabled)??b.queue[0]??-1,conflicts:b.conflicts,revision:b.revision,seen:i===host?seen:[],waiting,...b.summary[i+1]}]
  }).sort((x,y)=>y.updated-x.updated)
}
export async function touchPresence(db:D1Database,a:Access,now:number,mark=false){
  const {me,presence,id}=a
  if(me===host||(!mark&&presence[me]?.last&&now-presence[me].last<18000))return
  // A page refresh never counts as an explicit check-in.
  const path='$."'+me+'"'
  const sql=mark?'UPDATE teams SET presence=json_set(presence,?,?,?,?) WHERE id=? AND version=?':'UPDATE teams SET presence=json_set(presence,?,?) WHERE id=? AND version=?'
  const result=await db.prepare(sql).bind(path+'.last',now,...(mark?[path+'.check',now]:[]),id,a.version).run()
  check(result.meta.changes===1,stale,409)
  presence[me]={...presence[me],last:now,...(mark?{check:now}:{})}
}
export async function serveHub(db:D1Database,b:HubOp,ip:string,now:number):Promise<Hub|{deleted:true}>{
  let ticket=''
  if(b.kind==='team-new'){
    const title=clean(b.title,48)
    const incoming=b.seats??defaults
    check(Array.isArray(incoming)&&(incoming.length===3||incoming.length===4),'請設定三或四個固定席位。')
    const seats=incoming.map(validSeat)
    check(new Set(seats.map(s=>s.name.toLowerCase())).size===seats.length,'成員名稱不能重複。')
    await checkLimit(db,ip,now)
    const id=random(12),pass=random()
    const state:Roster={title,seats,keys:await Promise.all(seats.map(()=>fresh(pass))),cadence:15,generation:seats.map(()=>0)}
    await db.prepare('INSERT INTO teams (id,admin,state,version) VALUES (?,?,?,1)').bind(id,await hash(pass),JSON.stringify(state)).run()
    ticket=id+'.t.'+pass
  }
  const key=ticket||b.ticket
  check(typeof key==='string'&&key.split('.').length===3,denied,403)
  const a=await authorizeTeam(db,key),{me,state,id,pass,presence}=a
  const admin=me===host
  if(b.kind==='team-read'||b.kind==='team-check'){
    if(b.kind==='team-check')check(!admin,'主持人不能替助理回報巡檢。',403)
    await touchPresence(db,a,now,b.kind==='team-check')
  }else if(!ticket){
    check(admin,'僅團隊主持人可操作。',403)
    check(a.version===b.v,stale,409)
    if(b.kind==='team-delete'){
      const results=await db.batch([
        db.prepare('DELETE FROM rooms WHERE team_id=? AND EXISTS (SELECT 1 FROM teams WHERE id=? AND version=?)').bind(id,id,a.version),
        db.prepare('DELETE FROM teams WHERE id=? AND version=?').bind(id,a.version)
      ])
      check(results[1].meta.changes===1,stale,409)
      return {deleted:true}
    }
    const seat=b.seat
    let reset=''
    if(b.kind==='team-add-grok'){
      check(state.seats.length===3&&!state.seats.some(s=>isGrok(s.name)),'已有 Grok 或團隊席位已滿。')
      state.seats.push({...grokSeat})
      state.keys.push(await fresh(pass))
      state.generation.push(0)
    }else if(b.kind==='team-cadence'){
      check(typeof b.cadence==='number'&&cadenceOptions.includes(b.cadence),'請選擇巡檢間隔。')
      state.cadence=b.cadence
    }else if(b.kind==='team-rotate'||b.kind==='team-disable'){
      check(typeof seat==='number'&&Number.isInteger(seat)&&state.seats[seat])
      state.seats[seat].enabled=b.kind==='team-rotate'
      state.keys[seat]=await fresh(pass)
      state.generation[seat]++
      delete presence[seat]
      reset='$."'+seat+'"'
    }else throw new Problem('未知的團隊操作。')
    const result=await db.prepare('UPDATE teams SET state=?,version=version+1'+(reset?',presence=json_remove(presence,?)':'')+' WHERE id=? AND version=?')
      .bind(JSON.stringify(state),...(reset?[reset]:[]),id,a.version).run()
    check(result.meta.changes===1,stale,409)
    a.version++
  }
  const out:Hub={title:state.title,seats:state.seats,me,v:a.version,now,cadence:state.cadence,
    presence:state.seats.map((_,i)=>((admin||i===me)&&presence[i])||{last:0}),rooms:await listRooms(db,a,now)}
  if(ticket)out.ticket=ticket
  if(admin)out.invites=await Promise.all(state.keys.map(async(k,i)=>state.seats[i].enabled?id+'.a'+i+'.'+await derive(pass,k.salt):''))
  return out
}
