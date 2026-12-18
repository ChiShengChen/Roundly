export type Auth = { salt:string; digest:string }
const enc=new TextEncoder()
export function random(n=32){return hex(crypto.getRandomValues(new Uint8Array(n)))}
function hex(data:Uint8Array){return Array.from(data,n=>n.toString(16).padStart(2,'0')).join('')}
export async function hash(s:string){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))))}
export async function derive(pass:string,salt:string){
  const key=await crypto.subtle.importKey('raw',enc.encode(pass),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('Roundly/seat/'+salt))))
}
export async function fresh(pass:string){
  const salt=random(16)
  return {salt,digest:await hash(await derive(pass,salt))}
}
export function equal(a:string,b:string){
  let diff=a.length^b.length
  for(let i=0;i<a.length;i++) diff|=a.charCodeAt(i)^b.charCodeAt(i)
  return diff===0
}
export const denied='連結已失效、已過期，或主持人已關閉這個席位。'
