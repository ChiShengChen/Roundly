import { apply, check, CREDIT, fromBody, host, Problem, type Meeting, type Op, type View } from './meeting.ts'

import {upgrade} from './actions.ts'

type Auth = { salt:string; digest:string }
type State = { meeting:Meeting; keys:Auth[] }
type Row={id:string; admin:string; state:string; version:number; expires:number; presence:string}
type Body=Record<string,unknown>&Op
const enc=new TextEncoder()
function random(n=32){return hex(crypto.getRandomValues(new Uint8Array(n)))}
function hex(data:Uint8Array){return Array.from(data,n=>n.toString(16).padStart(2,'0')).join('')}
async function hash(s:string){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))))}
async function derive(pass:string,salt:string){
  const key=await crypto.subtle.importKey('raw',enc.encode(pass),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('Roundly/seat/'+salt))))
}
async function fresh(pass:string){
  const salt=random(16)
  return {salt,digest:await hash(await derive(pass,salt))}
}
function equal(a:string,b:string){
  let diff=a.length^b.length
  for(let i=0;i<a.length;i++) diff|=a.charCodeAt(i)^b.charCodeAt(i)
  return diff===0
}
const denied='連結已失效、已過期，或主持人已關閉這個席位。'
const stale='會議有新進度，請重新確認。'
export async function serve(db:D1Database,b:Body,ip:string,now=Date.now(),retries=3):Promise<View|{deleted:true}|{same:true;now:number;presence:number[];v:number}>{
  let row:Row, me=host, pass:string, id:string, state:State, ticket=''
  let seen:Record<string,number>={}
  if(b.kind==='create'){
    const meeting=fromBody(b,now)
    check(!('days' in b)||b.days===7||b.days===30||b.days===90,'請選擇有效期限。')
    const hour=Math.floor(now/3600000)
    const bucket=await hash('create/'+ip+'/'+hour)
    const count=await db.prepare('INSERT INTO creation_limits (bucket,n,until) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1 RETURNING n').bind(bucket,(hour+1)*3600000).first<{n:number}>()
    check(count && count.n<=40,'建立會議過於頻繁，請稍後再試。',429)
    id=random(12);pass=random();ticket=id+'.h.'+pass
    state={meeting,keys:await Promise.all(meeting.seats.map(()=>fresh(pass)))}
    row={id,admin:await hash(pass),state:JSON.stringify(state),presence:'{}',version:1,expires:now+(b.days===30||b.days===90?b.days*86400000:CREDIT)}
    await db.batch([
      db.prepare('DELETE FROM rooms WHERE expires <= ?').bind(now),
      db.prepare('DELETE FROM creation_limits WHERE until <= ?').bind(now),
      db.prepare('INSERT INTO rooms (id,admin,state,version,expires) VALUES (?,?,?,?,?)').bind(row.id,row.admin,row.state,row.version,row.expires)
    ])
  }else{
    check(typeof b.ticket==='string'&&/^[a-f0-9]{24}\.(h|[0-5])\.[a-f0-9]{64}$/.test(b.ticket),denied,403)
    const parts=b.ticket.split('.')
    id=parts[0];me=parts[1]==='h'?host:Number(parts[1]);pass=parts[2]
    const found=await db.prepare('SELECT * FROM rooms WHERE id=? AND expires>?').bind(id,now).first<Row>()
    check(found,denied,403);row=found
    state=JSON.parse(row.state)
    const digest=me===host?row.admin:state.keys[me]?.digest
    check(digest && equal(await hash(pass),digest) && (me===host||state.meeting.seats[me].enabled),denied,403)
    upgrade(state.meeting)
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
        const rotate=b.kind==='rotate'||b.kind==='revoke'
        if(rotate){
          state.keys[b.seat!]=await fresh(pass)
          delete seen[b.seat!]
        }
        check(enc.encode(JSON.stringify(state)).length<1400000,'此圓桌容量已滿，請匯出後另建圓桌。')
        const sql='UPDATE rooms SET state=?, version=version+1'+(rotate?', presence=json_remove(presence,?)':'')+' WHERE id=? AND version=? AND expires>?'
        const updated=await db.prepare(sql).bind(JSON.stringify(state),...(rotate?['$."'+b.seat+'"']:[]),id,row.version,now).run()
        // Simultaneous acknowledgements commute. Re-authorize on every retry.
        if(updated.meta.changes===0&&b.kind==='ack'&&retries>0)return serve(db,b,ip,now,retries-1)
        check(updated.meta.changes===1,stale,409)
        row.version++
      }
    }
  }
  const presence=state.meeting.seats.map((_,i)=>seen[i]||0)
  if(b.kind==='read'&&b.v===row.version)return {same:true,now,presence,v:row.version}
  const out:View={room:state.meeting,v:row.version,me,presence,now,expires:row.expires}
  if(ticket)out.ticket=ticket
  if(me===host)out.invites=await Promise.all(state.keys.map(async(a,i)=>state.meeting.seats[i].enabled?id+'.'+i+'.'+await derive(pass,a.salt):''))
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
