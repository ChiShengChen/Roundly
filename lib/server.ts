import { apply, check, CREDIT, fromBody, host, Problem, type Meeting, type Op, type View } from './meeting.ts'

import {upgrade} from './actions.ts'

import {denied,derive,equal,fresh,hash,random,type Auth} from './credentials.ts'
import {makeBrief,teamPattern,type Brief,type Hub} from './hub.ts'
import {authorizeTeam,checkLimit,serveHub,touchPresence,type Access} from './teams.ts'
type State = { meeting:Meeting; keys:Auth[]; brief?:Brief }
type Row={team_id:string|null;id:string; admin:string; state:string; version:number; expires:number; presence:string}
type Body=Record<string,unknown>&Op&{ticket?:string}
const enc=new TextEncoder()
const stale='會議有新進度，請重新確認。'
export async function serve(db:D1Database,b:Body,ip:string,now=Date.now(),retries=3):Promise<View|Hub|{deleted:true}|{same:true;now:number;presence:number[];v:number}>{
  if(b.kind.startsWith('team-'))return serveHub(db,b,ip,now)
  let access:Access|undefined
  const address=typeof b.ticket==='string'?teamPattern.exec(b.ticket):null
  if(address)access=await authorizeTeam(db,b.ticket!)
  let row:Row, me=host, pass:string, id:string, state:State, ticket=''
  let seen:Record<string,number>={}
  if(b.kind==='create'){
    check(!('days' in b)||b.days===7||b.days===30||b.days===90,'請選擇有效期限。')
    if(b.ticket!==undefined&&b.ticket!==''){
      check(access&&access.me===host&&!address?.[4],denied,403)
    }
    const meeting=fromBody(b,now,access?.state.seats)
    await checkLimit(db,ip,now)
    id=random(12);pass=random();ticket=access?b.ticket+'.'+id:id+'.h.'+pass
    state={meeting,keys:access?[]:await Promise.all(meeting.seats.map(()=>fresh(pass)))}
    if(access)state.brief=makeBrief(meeting,now)
    row={id,team_id:access?.id??null,admin:await hash(pass),state:JSON.stringify(state),presence:'{}',version:1,expires:now+(b.days===30||b.days===90?b.days*86400000:CREDIT)}
    const guard=access?' WHERE EXISTS (SELECT 1 FROM teams WHERE id=? AND version=?) AND (SELECT count(*) FROM rooms WHERE team_id=?)<24':''
    const result=await db.batch([
      db.prepare('DELETE FROM rooms WHERE expires <= ?').bind(now),
      db.prepare('DELETE FROM creation_limits WHERE until <= ?').bind(now),
      db.prepare('INSERT INTO rooms (id,admin,state,version,expires,team_id) SELECT ?,?,?,?,?,?'+guard)
        .bind(row.id,row.admin,row.state,row.version,row.expires,row.team_id,...(access?[access.id,access.version,access.id]:[]))
    ])
    check(result[2].meta.changes===1,'團隊已變更或已達 24 個有效圓桌。請重新整理。',409)
  }else{
    if(access){
      check(address?.[4],denied,403)
      id=address[4];me=access.me;pass=access.pass
    }else{
      check(typeof b.ticket==='string'&&/^[a-f0-9]{24}\.(h|[0-5])\.[a-f0-9]{64}$/.test(b.ticket),denied,403)
      const parts=b.ticket.split('.')
      id=parts[0];me=parts[1]==='h'?host:Number(parts[1]);pass=parts[2]
    }
    const found=await db.prepare('SELECT * FROM rooms WHERE id=? AND expires>?').bind(id,now).first<Row>()
    check(found&&(found.team_id??null)===(access?.id??null),denied,403);row=found
    state=JSON.parse(row.state)
    upgrade(state.meeting)
    if(access){
      // An appended team seat must not read an older room even with its ID.
      check(me===host||state.meeting.seats[me],denied,403)
      check(b.kind!=='rotate'&&b.kind!=='revoke','請從助理中心管理固定席位。',403)
      const synced=state.meeting.board.synced
      for(const [i,s] of state.meeting.seats.entries()){
        s.enabled=access.state.seats[i].enabled
        if(synced&&synced[i]?.generation!==access.state.generation[i])delete synced[i]
      }
      // When no remaining speaker is enabled the host can still skip or close the round.
      const queue=state.meeting.queue.filter(i=>state.meeting.seats[i].enabled)
      if(queue.length)state.meeting.queue=queue
      if(me!==host)await touchPresence(db,access,now)
    }else{
      const digest=me===host?row.admin:state.keys[me]?.digest
      check(digest && equal(await hash(pass),digest) && (me===host||state.meeting.seats[me].enabled),denied,403)
    }
    seen=JSON.parse(row.presence)
    if(b.kind==='delete'){
      check(me===host,'僅主持人可刪除',403)
      await db.prepare('DELETE FROM rooms WHERE id=?').bind(id).run()
      return {deleted:true}
    }
    if(me!==host && now-(seen[me]||0)>18000){
      seen[me]=now
      await db.prepare('UPDATE rooms SET presence=json_set(presence,?,?) WHERE id=? AND version=?').bind('$."'+me+'"',now,id,row.version).run()
    }
    if(b.kind!=='read'){
      if((me===host&&!['post','relay'].includes(b.kind))||['memory','progress'].includes(b.kind)) check(b.v===row.version,stale,409)
      const meeting=apply(state.meeting,b,me,now)
      if(meeting!==state.meeting){
        state.meeting=meeting
        if(access){
          if(b.kind==='synced')meeting.board.synced![me].generation=access.state.generation[me]
          state.brief=makeBrief(meeting,now)
        }
        const rotate=b.kind==='rotate'||b.kind==='revoke'
        if(rotate){
          state.keys[b.seat!]=await fresh(pass)
          delete seen[b.seat!]
        }
        check(enc.encode(JSON.stringify(state)).length<1400000,'此圓桌容量已滿，請匯出後另建圓桌。')
        const guard=access?' AND EXISTS (SELECT 1 FROM teams WHERE id=? AND version=?)':''
        const sql='UPDATE rooms SET state=?, version=version+1'+(rotate?', presence=json_remove(presence,?)':'')+' WHERE id=? AND version=? AND expires>?'+guard
        const updated=await db.prepare(sql).bind(JSON.stringify(state),...(rotate?['$."'+b.seat+'"']:[]),id,row.version,now,...(access?[access.id,access.version]:[])).run()
        // Simultaneous acknowledgements commute. Re-authorize on every retry.
        if(updated.meta.changes===0&&['ack','synced'].includes(b.kind)&&retries>0)return serve(db,b,ip,now,retries-1)
        check(updated.meta.changes===1,stale,409)
        row.version++
      }
    }
  }
  const presence=state.meeting.seats.map((seat,i)=>seat.enabled?seen[i]||0:0)
  if(b.kind==='read'&&b.v===row.version&&(!access||b.teamV===access.version))return {same:true,now,presence,v:row.version}
  const out:View={room:state.meeting,v:row.version,me,presence,now,expires:row.expires}
  if(ticket)out.ticket=ticket
  if(access)out.teamV=access.version
  if(me===host&&!access)out.invites=await Promise.all(state.keys.map(async(a,i)=>state.meeting.seats[i].enabled?id+'.'+i+'.'+await derive(pass,a.salt):''))
  return out
}
export async function handle(request:Request,db:D1Database|undefined){
  function reply(obj:unknown,status=200){return Response.json(obj,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})}
  try{
    check(db,'資料庫尚未連線',503)
    check(request.headers.get('content-type')?.split(';')[0]==='application/json','需要 JSON 請求',415)
    check(request.headers.get('sec-fetch-site')!=='cross-site','無法從其他網頁送出',403)
    const stream=request.body?.getReader();check(stream)
    const decoder=new TextDecoder()
    let raw='',size=0
    for(;;){
      const {value,done}=await stream.read()
      if(done)break
      size+=value.byteLength;check(size<=24000,'內容過長',413)
      raw+=decoder.decode(value,{stream:true})
    }
    let body:Body
    try{body=JSON.parse(raw+decoder.decode())}catch{throw new Problem('資料格式錯誤')}
    check(body&&typeof body.kind==='string')
    return reply(await serve(db,body,request.headers.get('cf-connecting-ip')||'unknown'))
  }catch(e){
    if(e instanceof Problem)return reply({error:e.message},e.status)
    return reply({error:'會議室暫時無法連線，請稍後再試。'},503)
  }
}
