import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Bell,Check,ChevronRight,MessagesSquare,Layers3,SquareCheckBig,Plus,Copy,ArrowUpRight,CalendarDays,CheckCheck,Upload,Radio,ArrowRight,NotebookPen,AlarmClock,Send,Square,TriangleAlert} from 'lucide-react'
import {colors,host,speaker,type Meeting} from '../lib/meeting'
import {candidates,current,describe,disputed,factKey,handoff,inbox,parseFacts,pending,stages,topic,type Bulletin,type Fact,type Task} from '../lib/shared'
import {SyncBar} from './team'
import {Pixel} from './pixels'
import type {Model,Page} from './useRoom'

const date=(at:number)=>new Date(at).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
const eventNames={start:'開會通知',end:'散會通知',task:'任務通知',memory:'記憶更新',decision:'主持人決議'}
function Who({r,i}:{r:Meeting;i:number}){
  const a=r.seats[i]
  return <span className="who" style={{color:colors[a?.icon]||'#c3b3ff'}}>{a&&<Pixel s={a} size={24}/>}{speaker(r,i)}</span>
}
function Empty({icon,title,children}:{icon:ReactNode;title:string;children:ReactNode}){
  return <div className="empty"><span className="emptyIcon">{icon}</span><h2>{title}</h2><p>{children}</p></div>
}
function waiting(r:Meeting,b:Bulletin){return b.targets.filter(i=>r.seats[i].enabled&&pending(b,i))}
export function Navigation({m}:{m:Model}){
  const {view:{room:r,me},page,go}=m,b=r.board
  const unanswered=me===host?b.events.filter(e=>waiting(r,e).length&&['start','end'].includes(e.type)).length:inbox(r,me).length
  const items:[Page,string,typeof Bell,number][]=[
    ['discussion','討論',MessagesSquare,0],['memory','記憶',Layers3,b.facts.filter(disputed).length],
    ['tasks','任務',SquareCheckBig,b.tasks.filter(t=>t.stage!==2&&(me===host||me===t.owner)).length],
    ['inbox','通知',Bell,unanswered]
  ]
  return <nav className="workspaceNav" aria-label="圓桌功能">{items.map(([key,text,Icon,n])=>
    <button key={key} aria-label={text} aria-current={page===key?'page':undefined} onClick={()=>go(key)}>
      <Icon size={18}/>{text}{n>0&&<span className={'badge '+key}>{n}</span>}
    </button>)}</nav>
}
export function MeetingActions({m}:{m:Model}){
  const {view:{room:r,me},open}=m
  if(me!==host)return null
  return <div className="row split controls">
    {r.mode==='done'&&r.board.sessions.length>0&&<button className="outline" onClick={()=>open('summary')}><NotebookPen size={15}/>補充結論</button>}
    {r.mode!=='done'&&<button className="outline" onClick={()=>open('finish')}><Square size={14}/>散會通知</button>}
    <button className="primary" onClick={()=>open('call')}><Radio size={17}/>{r.mode==='done'?'召集開會':'另開議題'}</button>
  </div>
}
export function Workspace({m}:{m:Model}){
  const {page,view:{room:r,me},open}=m
  if(page==='discussion')return null
  const admin=me===host
  return <div className="workspace" key={page}>
    <div className="boardHeader">
      <div><h2>{page==='memory'?'共享記憶':page==='tasks'?'任務分工':'通知中心'}</h2>
        <small>{page==='memory'?'同名項目自動比對，保留每個來源':page==='tasks'?r.board.tasks.filter(t=>t.stage===2).length+' / '+r.board.tasks.length+' 件已完成':admin?'確認回執來自各席位':'請逐則確認收到的通知'}</small>
      </div>
      {page==='memory'?<button className="primary" onClick={()=>open('capture')}><Upload size={16}/>匯入記憶</button>:
        page==='tasks'&&admin?<button className="primary" onClick={()=>open('task')}><Plus size={17}/>分派任務</button>:
        <button className="outline" onClick={()=>open('digest')}><Copy size={16}/>交接摘要</button>}
    </div>
    {page==='memory'?<Memories m={m}/>:page==='tasks'?<Tasks m={m}/>:<Notices m={m}/>}
  </div>
}
function Memories({m}:{m:Model}){
  const {view:{room:r,me},open}=m
  const [search,setSearch]=useState('')
  const rows=r.board.facts.filter(f=>!search||describe(r,f).toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>Number(disputed(b))-Number(disputed(a))||b.versions.at(-1)!.at-a.versions.at(-1)!.at)
  return <>
    <SyncBar m={m}/>
    <div className="between boardsearch">{r.board.facts.length>0&&<input type="search" aria-label="搜尋記憶" placeholder="搜尋項目、內容或來源" value={search} onChange={e=>setSearch(e.target.value)}/>}
      <button className="soft" onClick={()=>open('digest')}><Copy size={16}/>交接摘要</button></div>
    {!rows.length&&<Empty icon={<Layers3/>} title={search?'查無符合的記憶':'把各自知道的事放在一起'}>{search?'試試其他字詞。':'從一位助理開始，貼上它提供的資料。例「回程日期：1/17」。每位成員都能看到你匯入的內容。'}</Empty>}
    {rows.map(f=>{
      const options=candidates(f),conflict=options.length>1,decided=f.versions.some(v=>v.decision)
      return <section key={f.key} className={'boardCard'+(conflict?' conflict':'')}>
        <div className="between"><h3>{f.label}</h3><span className={'stateLabel '+(conflict?'alert':decided?'good':'')}>{conflict?<><TriangleAlert size={14}/>待釐清</>:decided?'已定案':'已共享'}</span></div>
        {options.map(v=><div className="factLine" key={v.value}><div className="row wrap">{v.sources.map(i=><Who key={i} r={r} i={i}/>)}</div><p>{v.value}</p></div>)}
        <details><summary>{f.versions.length} 筆來源與異動</summary>
          {[...f.versions].reverse().map((v,i)=><div className="logLine" key={i}><small>v{v.rev||1} · {date(v.at)} · {speaker(r,v.source)} {v.decision?'定案':v.by!==v.source?'由主持人代貼':'提供'}</small><p>{v.value}</p></div>)}
        </details>
        <div className="row wrap cardButtons">
          {me===host&&conflict&&<button className="outline" onClick={()=>open('call',{target:f.key})}><MessagesSquare size={16}/>開會釐清</button>}
          {me===host&&<button className={conflict?'primary':'soft'} onClick={()=>open('decide',{target:f.key})}><Check size={16}/>{conflict?'確認決議':'修訂'}</button>}
          <button className="soft" onClick={()=>open('capture',{target:f.key})}><Plus size={16}/>補充</button>
        </div>
      </section>
    })}
  </>
}
function Tasks({m}:{m:Model}){
  const {view:{room:r,me},open}=m,admin=me===host
  const [owner,set]=useState<number|null>(null)
  const rows=r.board.tasks.filter(t=>owner===null||t.owner===owner).sort((a,b)=>Number(a.stage===2)-Number(b.stage===2)||(a.due||'z').localeCompare(b.due||'z'))
  return <>
    <div className="filters" aria-label="依負責人篩選">
      {[null,host,...r.seats.map((_,i)=>i)].map(i=><button key={i??'all'} aria-pressed={owner===i} onClick={()=>set(i)}>{i===null?'全部':i===me?'我的':speaker(r,i)}</button>)}
    </div>
    {!rows.length&&<Empty icon={<SquareCheckBig/>} title="目前沒有任務">{admin?'按「分派任務」，或點一則發言轉成待辦。':'主持人交辦的工作會出現在這裡。'}</Empty>}
    {rows.map(t=>{
      const overdue=t.due&&t.stage!==2&&Date.parse(t.due+'T23:59:59')<m.view.now
      return <section key={t.id} className="boardCard">
        <div className="between"><Who r={r} i={t.owner}/><span className={'stateLabel st'+t.stage}>{stages[t.stage]}</span></div>
        <h3>{t.title}</h3>
        {t.due&&<small className={'row narrow'+(overdue?' danger':'')}><CalendarDays size={16}/>{t.due} {overdue?'已逾期':'到期'}</small>}
        {t.note&&<p className="taskNote">{t.note}</p>}
        <div className="between wrap">
          <small>{speaker(r,t.by)} · {date(t.at)} 更新</small>
          <div className="row narrow">
            {admin&&<button className="soft" onClick={()=>open('task',{target:t.id})}>編輯分工</button>}
            {(admin||me===t.owner)&&<button className="outline" onClick={()=>open('progress',{target:t.id})}><NotebookPen size={15}/>回報進度</button>}
          </div>
        </div>
      </section>
    })}
  </>
}
export function Alerts({m}:{m:Model}){
  const {view:{room:r,me},ticket,notify}=m
  const latest=useRef(new Map<string,number>())
  useEffect(()=>{
    if(me===host||!ticket)return
    const list=inbox(r,me)
    const changed=list.find(b=>latest.current.get(b.id)!==(b.reminder||b.at))
    latest.current=new Map(list.map(b=>[b.id,b.reminder||b.at]))
    if(!changed)return
    const text=eventNames[changed.type]+' · 有 '+list.length+' 則通知待確認'
    notify(text)
    try{
      if(document.hidden&&sessionStorage.getItem('roundly-alerts')==='on'&&'Notification'in window&&Notification.permission==='granted'&&'serviceWorker'in navigator)
        void navigator.serviceWorker.ready.then(reg=>reg.showNotification('Roundly 小圓桌',{body:text,tag:'roundly-update',icon:'/icon-180.png'})).catch(()=>{})
    }catch{}
  },[r,me,ticket,notify])
  if(me===host||m.page!=='discussion')return null
  const list=inbox(r,me)
  if(!list.length)return null
  return <button className="alertStrip" onClick={()=>m.go('inbox')}><Bell size={15}/>{eventNames[list[0].type]} · {list.length} 則待確認<ChevronRight size={16}/></button>
}
function Notices({m}:{m:Model}){
  const {view:{room:r,me,presence,now},act,notify,busy,ticket}=m,admin=me===host
  const [alert,set]=useState(()=>{try{return sessionStorage.getItem('roundly-alerts')==='on'&&'Notification'in window&&Notification.permission==='granted'}catch{return false}}),[all,filter]=useState(false)
  async function toggle(){
    try{
      if(!alert&&(!('Notification'in window)||!('serviceWorker'in navigator)||await Notification.requestPermission()!=='granted'))return notify('這個瀏覽器未開放通知，仍可在此頁接收。')
      sessionStorage.setItem('roundly-alerts',alert?'off':'on');set(!alert)
    }catch{notify('此瀏覽器無法啟用裝置提醒。')}
  }
  const list=r.board.events.filter(e=>admin||e.targets.includes(me))
  const items=all?list:list.filter(b=>admin?waiting(r,b).length:pending(b,me))
  return <>
    <MeetingActions m={m}/>
    {admin&&<div className="presenceGrid">{r.seats.map((s,i)=><div key={i}><Pixel s={s} size={35}/><b>{s.name}</b><small>{!s.enabled?'已撤銷':!ticket?'示範':!presence[i]?'尚未連線':now-presence[i]<48000?'最近連線':'暫離'}</small></div>)}</div>}
    <small>{!ticket?'這是示範。開會、散會與交辦只會在本頁演練。':admin?'通知會存到每位有效成員的站內信箱。離線席位下次開啟可讀取，回執表示該席位已按確認或由接收程式回報。':'這個頁面會自動更新。切到背景時瀏覽器可能暫停同步，關頁後請重新進場查看。'}</small>
    {!admin&&<button className="soft" onClick={toggle}><Bell size={15}/>{alert?'關閉本頁裝置提醒':'開啟本頁裝置提醒'}</button>}
    <div className="segments tabs"><button aria-pressed={!all} onClick={()=>filter(false)}>待確認</button><button aria-pressed={all} onClick={()=>filter(true)}>全部通知</button></div>
    {!items.length&&<Empty icon={<CheckCheck/>} title={all?'尚無通知':'目前沒有待確認通知'}>開會、散會、記憶與分工更新都會留在這裡。</Empty>}
    {items.map(b=>{
      const left=waiting(r,b),confirmed=b.targets.filter(i=>b.receipts[i])
      return <section className="boardCard" key={b.id}>
        <div className="between"><h3 className="row narrow"><Bell size={16}/>{eventNames[b.type]}</h3><small>{date(b.at)}</small></div>
        <p>{b.text}</p>
        {b.reminder&&<small>最近提醒於 {date(b.reminder)}</small>}
        {admin?<><div className="between"><small>已發布 {b.targets.length} 席 · 已確認 {confirmed.length} 席</small>
          {!!left.length&&<button className="soft" disabled={busy} onClick={async()=>{if(await act({kind:'remind',target:b.id}))notify('已更新 '+left.length+' 席的站內提醒')}}><AlarmClock size={15}/>提醒未確認者</button>}</div>
          <div className="receipts">{b.targets.map(i=><div key={i} className="between"><Who r={r} i={i}/><small className={b.receipts[i]?'confirmed':''}>{b.receipts[i]?(b.listeners?.includes(i)?'程式收件 · ':'已確認 · ')+date(b.receipts[i]):r.seats[i].enabled?'待確認':'已撤銷'}</small></div>)}</div></>:
          b.receipts[me]?<small className="confirmed">已確認 · {date(b.receipts[me])}</small>:<button className="primary" disabled={busy} onClick={()=>act({kind:'ack',target:b.id})}><CheckCheck size={16}/>確認收到</button>}
      </section>
    })}
  </>
}

function Owner({m,value,set,label,allowAll=false}:{m:Model;value:number;set:(n:number)=>void;label:string;allowAll?:boolean}){
  return <label className="field">{label}
    <select value={value} onChange={e=>set(Number(e.target.value))}>
      {allowAll?<option value={-2}>所有成員</option>:<option value={host}>主持人</option>}
      {m.view.room.seats.map((s,i)=><option key={i} value={i}>{s.name} · {s.role}</option>)}
    </select>
  </label>
}
function Capture({m,f}:{m:Model;f?:Fact}){
  const {view:{room:r,me},focus,act,go,show,busy}=m
  const e=r.entries.find(x=>x.id===focus.entry)
  const [source,setSource]=useState(me===host?e?.from??host:me)
  const [text,setText]=useState(f?f.label+'：':e?'討論筆記：'+e.text.replace(/[\r\n]+/g,' ').slice(0,480):'')
  const lines=parseFacts(text)
  const valid=lines.length>0&&lines.length<=25&&lines.every(l=>l.label&&l.value&&l.label.length<=48&&l.value.length<=480)
  const extract='請只根據這段對話中我同意分享給其他助理的「'+r.title+'」資料，整理成每行一項的「項目：內容」，最多 25 行。日期請標清當地時區與用途，未知就略過。不要附帳號、憑證、私人連結或敏感資料。'+(r.board.facts.length?'同一件事請優先沿用這些項目名稱：'+r.board.facts.map(f=>f.label).join('、'):'')
  return <div className="sheetbody">
    {me===host?<Owner m={m} value={source} set={setSource} label="記憶來源"/>:<Who r={r} i={me}/>}
    <label className="field">每行一筆，項目與內容用冒號分開<textarea rows={5} maxLength={5600} value={text} onChange={e=>setText(e.target.value)} placeholder={'回程日期：1/17\n目的地：溫哥華\n行李：轉接頭、雨衣'}/></label>
    {e&&<small>已帶入發言的前 480 字，請把「討論筆記」換成具體項目名稱。</small>}
    {lines.length>0&&<div className="checks">
      {lines.slice(0,25).map((l,i)=>{
        const key=factKey(l.label)
        const prev=r.board.facts.find(f=>f.key===key)
        const invalid=!l.label||!l.value||l.label.length>48||l.value.length>480
        return <div key={i}><b>{l.label||'第 '+(i+1)+' 行'}</b><small>{invalid?'請檢查格式與長度':prev?'將與「'+prev.label+'」比對':'新增項目'}</small></div>
      })}
      {lines.length>25&&<small>一次最多 25 行</small>}
    </div>}
    <small>所有成員都能讀取。相同項目若有不同內容，會並列等你釐清。請自行審核後再分享，原本的助理對話不會自動匯入。</small>
    <button className="primary" disabled={!valid||busy} onClick={async()=>{
      if(await act({kind:'memory',seat:source,text})){go('memory');show('none');m.notify('已比對記憶，重複內容會合併。')}
    }}><Upload size={16}/>比對並共享</button>
    <button className="outline" onClick={()=>m.copy(extract,'已複製整理指令，請貼給原本的助理。')}><Copy size={16}/>複製給助理的整理指令</button>
  </div>
}
function Decide({m,f}:{m:Model;f:Fact}){
  const {view:{room:r},busy,act,show}=m
  const [initial]=useState(f.versions.length)
  const [text,set]=useState(disputed(f)?'':candidates(f)[0].value)
  const stale=f.versions.length!==initial
  return <div className="sheetbody">
    <h3>{f.label}</h3>
    {candidates(f).map(v=><button className="selectValue" key={v.value} aria-pressed={v.value===text} onClick={()=>set(v.value)}>
      <div className="grow"><small>{v.sources.map(i=>speaker(r,i)).join('、')}</small><p>{v.value}</p></div>{text===v.value?<Check/>:<ArrowRight size={18}/>}
    </button>)}
    <label className="field">採用其中一版，或寫下整合結果<input value={text} onChange={e=>set(e.target.value)} maxLength={480} placeholder="例：1/17 溫哥華起飛，1/18 台北抵達"/></label>
    <small>原始版本會保留。定案後所有席位會收到決議，後續若有不同說法會重新標記。</small>
    {stale&&<p className="warn">已收到新版本，請關閉後重新核對。</p>}
    <button className="primary" disabled={busy||!text.trim()||stale} onClick={async()=>{if(await act({kind:'decide',target:f.key,text})){show('none');m.notify('已更新共享記憶並發布決議。')}}}><CheckCheck size={17}/>定案並同步</button>
  </div>
}
function TaskForm({m,t}:{m:Model;t?:Task}){
  const {panel,view:{room:r},focus,act,go,busy,show}=m
  const e=r.entries.find(x=>x.id===focus.entry)
  const [owner,setOwner]=useState(t?.owner??e?.from??0)
  const [text,setText]=useState(t?.title??e?.text.slice(0,240)??'')
  const [due,setDue]=useState(t?.due??'')
  const [stage,setStage]=useState(t?.stage??0),[note,setNote]=useState(t?.note??'')
  const [original]=useState(JSON.stringify(t))
  const report=panel==='progress'
  const stale=original!==JSON.stringify(t)
  async function submit(){
    const ok=await act(report?{kind:'progress',stage,text:note,target:t!.id}:{kind:'task',seat:owner,text,due,target:t?.id})
    if(ok){go('tasks');show('none');m.notify(report?'進度已更新':owner===host?'已加入自己的任務':'已分派給 '+speaker(r,owner)+' 並發布站內通知')}
  }
  return <div className="sheetbody">
    {report?<><h3>{t?.title}</h3>
      <div className="segments tabs">{stages.map((s,i)=><button key={s} aria-pressed={stage===i} onClick={()=>setStage(i)}>{s}</button>)}</div>
      <label className="field">進度或完成結果<textarea value={note} onChange={e=>setNote(e.target.value)} maxLength={480} rows={4} placeholder="補充進度、卡住的地方或處理結果"/></label></>:
      <><label className="field">工作內容<textarea value={text} onChange={e=>setText(e.target.value)} maxLength={240} rows={3} placeholder="例如，確認機票上的當地起飛時間"/></label>
      <Owner m={m} value={owner} set={setOwner} label="負責人"/>
      <label className="field">到期日 <span>選填</span><input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label>
      <small>{t&&owner!==t.owner?'改派會重設進度和備註，並通知原負責人。':'所有人皆可查看任務，只有負責人和主持人能回報。交辦後仍需負責人實際處理。'}</small></>}
    {stale&&<p className="warn">此任務已更新。請重新開啟並核對。</p>}
    <button className="primary" disabled={busy||stale||!text.trim()} onClick={submit}><Check size={17}/>{report?'儲存進度':owner===host?'儲存任務':'儲存並通知負責人'}</button>
  </div>
}
function CallForm({m,f}:{m:Model;f?:Fact}){
  const {view:{room:r},act,go,busy,show,panel}=m
  const summary=panel==='summary',finish=panel==='finish'||summary,b=r.board,live=r.mode!=='done'
  const [text,set]=useState(f?'釐清'+f.label:!b.sessions.length?r.title:'')
  const [note,write]=useState(''),[rounds,count]=useState(1)
  const [start]=useState(r.epoch)
  const valid=start===r.epoch
  const names=r.seats.filter(s=>s.enabled).map(s=>s.name)
  async function submit(){
    const ok=await act(finish?{kind:summary?'summary':'end',text:note}:{kind:'call',text,note,rounds,target:f?.key})
    if(ok){go(finish?'inbox':'discussion');show('none');m.notify(m.ticket?'已向 '+names.length+' 席發布'+(summary?'決議':finish?'散會':'開會')+'通知。':'已在示範圓桌演練。')}
  }
  return <div className="sheetbody">
    {finish?<><h3>{topic(r)}</h3>{summary&&<p>上次結論　{b.sessions.at(-1)?.summary}</p>}<small>{b.facts.filter(disputed).length} 項歧見 · {b.tasks.filter(t=>t.stage!==2).length} 件未完成任務。散會後仍會保留。</small></>:
      <><label className="field">本次議題<input value={text} maxLength={100} placeholder="想問大家什麼？" onChange={e=>set(e.target.value)}/></label>
      {f&&<p className="warn">{describe(r,f)}</p>}
      <div className="between"><b>討論輪數</b><div className="segments">{[1,2,3,4,5].map(n=><button key={n} aria-pressed={rounds===n} onClick={()=>count(n)}>{n}</button>)}</div></div></>}
    <label className="field">{summary?'更新後的完整結論':finish?'會議結論與交代事項':'開場補充'} {!summary&&<span>選填</span>}<textarea rows={3} maxLength={finish?800:1200} placeholder={finish?'留給大家的決議或下一步':'請各自提出觀點、依據與建議'} value={note} onChange={e=>write(e.target.value)}/></label>
    <div className="tile"><div className="row wrap">{r.seats.map((s,i)=>s.enabled&&<Who r={r} key={i} i={i}/>)}</div>
    <small>{!m.ticket?'示範操作只留在這個頁面。':'一次發布至所有有效席位。未連線者重新進場後可查看，原有連結繼續有效。'}</small></div>
    {!finish&&live&&<p className="warn">會先結束目前的討論並發布散會通知，再讓大家依序討論新議題。前一場發言保留在會議紀錄。</p>}
    {!valid&&<p className="warn">討論或資料已有更新，請關閉後重新核對。</p>}
    <button className="primary" onClick={submit} disabled={busy||!valid||(summary&&!note.trim())||(!finish&&(!text.trim()||!names.length))}><Send size={16}/>{summary?'發布補充結論':finish?'散會並通知全員':'開會並通知全員'}</button>
  </div>
}
function Digest({m}:{m:Model}){
  const {view:{room:r,me}}=m
  const [i,set]=useState(me===host?-2:me)
  const text=handoff(r,i===-2?undefined:i)
  return <div className="sheetbody">
    <Owner m={m} label="交接對象" value={i} set={set} allowAll/>
    <div className="preview infobox">{text}</div>
    <small>包含共享記憶、未決事項、所選對象的任務和最近五場結論。複製後可貼回原本的助理對話，請先核對內容。</small>
    <button className="primary" onClick={()=>m.copy(text,'已複製交接摘要。')}><Copy size={16}/>複製交接摘要</button>
  </div>
}
function Opinions({m}:{m:Model}){
  const {view:{room:r,me}}=m
  const log=current(r)
  return <div className="sheetbody"><h3>{topic(r)}</h3>
    {r.seats.map((s,i)=>{
      const views=log.filter(e=>e.from===i)
      return <section className="tile" key={i}><Who r={r} i={i}/><small>{s.role}</small>
        {views.length?views.map(e=><div key={e.id}><small>第 {e.round} 輪 {e.via?'· 主持人代貼':''}</small><p>{e.text}</p>
          {me===host&&<button className="soft" onClick={()=>m.open('task',{entry:e.id})}>轉成任務<ArrowUpRight size={14}/></button>}</div>):<small>本場尚未發言</small>}</section>
    })}
    <MeetingActions m={m}/>
  </div>
}
export function WorkspaceSheet({m}:{m:Model}){
  const {panel,focus,view:{room:r,me}}=m
  const f=r.board.facts.find(f=>f.key===focus.target)
  const t=r.board.tasks.find(t=>t.id===focus.target)
  const admin=me===host
  switch(panel){
    case 'capture':return <Capture m={m} f={f}/>
    case 'decide':return admin&&f&&<Decide m={m} f={f}/>
    case 'task':return admin&&<TaskForm m={m} t={t}/>
    case 'progress':return t&&<TaskForm m={m} t={t}/>
    case 'summary':case 'call':case 'finish':return admin&&<CallForm m={m} f={f}/>
    case 'digest':return <Digest m={m}/>
    case 'opinions':return <Opinions m={m}/>
  }
  return null
}
