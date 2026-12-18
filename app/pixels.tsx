import type {CSSProperties} from 'react'
import {colors,type Seat} from '../lib/meeting'
export function Pixel({s,size=42}:{s:Seat;size?:number}){
  return <span className="avatar" style={{'--tone':colors[s.icon],width:size,height:size} as CSSProperties}><img src={'/seat'+s.icon+'.png'} alt=""/></span>
}
export function Voice(){
  return <span className="voice" aria-hidden="true"><i/><i/><i/><i/><i/></span>
}
export function Brand(){
  return <span className="brand"><img src="/favicon.svg" width="34" height="34" alt=""/>Roundly</span>
}
export function stamp(n:number,demo=false){
  return new Date(n).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:demo?'Asia/Taipei':undefined})
}
