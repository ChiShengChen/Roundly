import {useState,useEffect,useRef,useCallback} from 'react'
import {apply,demoRoom,fromBody,host,Problem,type View,type Op,type Seat} from '../lib/meeting'
export type Saved={title:string;ticket:string;expires:number}
export type Page='discussion'|'memory'|'tasks'|'inbox'
export type Focus={target?:string;entry?:string}
export type Form={standby?:boolean;days?:number;travel?:boolean;title:string;seats:Seat[];rounds:number;note:string}
export type Panel='summary'|'capture'|'decide'|'task'|'progress'|'call'|'finish'|'digest'|'opinions'|'new'|'history'|'help'|'seats'|'relay'|'record'|'menu'|'link'|'none'|'invite'|'confirm'|'entry'|'paste'
const savedKey='roundly-saved-1'
export function loadSaved():Saved[]{
  try{return (JSON.parse(localStorage.getItem(savedKey)||'[]') as Saved[]).filter(s=>s.expires>Date.now()&&/^[a-f0-9]{24}\.h\.[0-9a-f]{64}$/.test(s.ticket))}catch{return []}
}
function writeSaved(list:Saved[]){
  try{localStorage.setItem(savedKey,JSON.stringify(list.slice(0,40)));return true}catch{return false}
}
export function address(t:string){return location.origin+'/#'+(t.split('.')[1]==='h'?'host':'join')+'='+t}
export function parseUrl(s:string){
  const result=s.match(/#(join|host)=([a-f0-9]{24}\.(?:h|[0-5])\.[a-f0-9]{64})(?![a-f0-9])/)
  if(!result||result[1]!== (result[2].split('.')[1]==='h'?'host':'join'))return ''
  return result[2]
}
function sample():View{return {room:demoRoom(),v:1,me:host,presence:[],expires:0,now:0}}
type Result=View&{same?:boolean;deleted?:boolean}
async function call(data:object){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),15500)
  try{
    const res=await fetch('/api/table',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data),cache:'no-store',signal:c.signal})
    const o=await res.json() as Result & {error?:string}
    if(!res.ok)throw new Problem(o.error||'暫時無法連線',res.status)
    return o as Result
  }catch(e){
    if(e instanceof Problem)throw e
    throw new Problem('連線已中斷，請重新確認會議狀態。',503)
  }finally{clearTimeout(timer)}
}
export function useRoom(){
  const [copyText,fallback]=useState('')
  const [ticket,setTicket]=useState(''),[view,setView]=useState<View>(sample)
  const [ready,setReady]=useState(false),[error,setError]=useState(''),[offline,setOffline]=useState(false)
  const [busy,setBusy]=useState(false),[panel,show]=useState<Panel>('none'),[notice,setNotice]=useState('')
  const [page,go]=useState<Page>('discussion')
  const [focus,choose]=useState<Focus>({})
  function open(panel:Panel,focus:Focus={}){choose(focus);show(panel)}
  const [saved,setSaved]=useState<Saved[]>([])
  const last=useRef(0),active=useRef(''),sending=useRef(false),toastTimer=useRef<number>(0)
  const notify=useCallback((s:string)=>{
    clearTimeout(toastTimer.current);setNotice(s)
    toastTimer.current=window.setTimeout(()=>setNotice(''),3200)
  },[])
  const remember=useCallback((t:string,data:View)=>{
    if(data.me!==host)return
    const list=[{ticket:t,title:data.room.title,expires:data.expires},...loadSaved().filter(s=>s.ticket!==t)]
    setSaved(list)
    if(!writeSaved(list)) notify('瀏覽器無法保存會議，請備份主持人連結。')
  },[notify])
  function forget(t:string){
    const list=loadSaved().filter(s=>s.ticket!==t)
    writeSaved(list);setSaved(list)
  }
  const sync=useCallback(async(t:string)=>{
    if(!t||active.current!==t)return
    try{
      const data=await call({kind:'read',ticket:t,v:last.current})
      if(active.current!==t||data.v<last.current)return
      if(!last.current)remember(t,data)
      setError('');setOffline(false);setReady(true)
      last.current=data.v
      setView(old=>data.same?{...old,now:data.now,presence:data.presence}:data)
    }catch(e){
      if(active.current!==t)return
      const problem=e as Problem
      if(problem.status===403){
        active.current='';show('none');setError(problem.message);setView(sample());setReady(true);forget(t)
      }else{
        setOffline(true)
        if(!last.current){setError(problem.message);setReady(true)}
      }
    }
  },[remember])
  const switchRoom=useCallback((t:string,data?:View,update=true)=>{
    if(update)history.replaceState(null,'',t?address(t):'/')
    go('discussion');choose({});fallback('')
    active.current=t;last.current=data?.v||0
    setTicket(t);setError('');setOffline(false);show('none');setReady(!t||!!data)
    setView(data||sample())
    if(t&&data)remember(t,data)
    else if(t)void sync(t)
  },[sync,remember])
  useEffect(()=>{
    function start(){
      const source=location.hash
      const t=parseUrl(source)
      setSaved(loadSaved());switchRoom(t,undefined,false)
      if(!t&&source){setError('會議連結不完整，請重新貼上完整連結。')}
    }
    start()
    addEventListener('hashchange',start)
    if('serviceWorker'in navigator&&location.protocol==='https:')void navigator.serviceWorker.register('/sw.js').catch(()=>{})
    return ()=>removeEventListener('hashchange',start)
  },[switchRoom])
  useEffect(()=>{
    if(!ticket)return
    let stopped=false,timeout=0
    async function poll(){
      if(active.current!==ticket||stopped)return
      if(!document.hidden||view.me!==host)await sync(ticket)
      if(!stopped)timeout=window.setTimeout(poll,document.hidden&&view.me===host?14000:view.room.mode==='done'?9000:3300)
    }
    timeout=window.setTimeout(poll,3300)
    const refresh=()=>{if(!document.hidden)void sync(ticket)}
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('online',refresh)
    return ()=>{stopped=true;window.clearTimeout(timeout);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('online',refresh)}
  },[ticket,sync,view.room.mode,view.me])
  async function create(f:Form){
    if(sending.current)return
    try{
      sending.current=true;setBusy(true)
      fromBody(f,Date.now())
      const data=await call({kind:'create',...f})
      switchRoom(data.ticket!,data)
      show('invite')
    }catch(e){notify((e as Error).message)}finally{sending.current=false;setBusy(false)}
  }
  async function act(op:Op){
    if(sending.current)return false
    const body={epoch:view.room.epoch,id:crypto.randomUUID(),...op}
    try{
      sending.current=true;setBusy(true)
      if(!ticket){
        if(op.kind==='delete')switchRoom('')
        else{const room=apply(view.room,body,host);setView({...view,room,v:view.v+1})}
        return true
      }
      const v=await call({...body,v:view.v,ticket})
      if(active.current!==ticket)return false
      if(v.deleted){forget(ticket);switchRoom('');notify('已刪除會議和所有席位連結。');return true}
      if(v.v>=last.current){last.current=v.v;setView(v)}
      setOffline(false);return true
    }catch(e){
      notify((e as Error).message)
      if(ticket)void sync(ticket)
      return false
    }finally{sending.current=false;setBusy(false)}
  }
  async function copy(txt:string,what='已複製'){
    try{await navigator.clipboard.writeText(txt);notify(what)}
    catch{fallback(txt)}
  }
  return {page,go,focus,open,ticket,view,ready,error,offline,busy,panel,show,notice,notify,saved,forget,create,act,switchRoom,copy,copyText,fallback}
}
export type Model=ReturnType<typeof useRoom>
