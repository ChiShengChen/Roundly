export const host=-1
export class Problem extends Error {
  status:number
  constructor(msg:string,status=400){super(msg);this.status=status}
}
export function check(ok:unknown,msg='格式錯誤，請重新填寫',status=400):asserts ok {
  if(!ok) throw new Problem(msg,status)
}
export function clean(x:unknown,limit:number,min=1):string{
  check(typeof x==='string')
  const t=x.trim()
  check(t.length>=min && t.length<=limit,'請檢查內容長度，上限 '+limit+' 字。')
  check(!/[a-f0-9]{24}\.(?:[ht]|a?[0-5])\.[a-f0-9]{64}/i.test(t),'請勿將專屬連結貼進會議。')
  return t
}
