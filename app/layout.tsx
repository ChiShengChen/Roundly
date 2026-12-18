import type { Metadata,Viewport } from 'next'
import './globals.css'

export const metadata:Metadata={
  title:'Roundly 小圓桌',
  description:'在手機上主持跨平台 AI 圓桌會議。邀請助理輪流討論，隨時插話，保留決議。',
  manifest:'/manifest.webmanifest',referrer:'no-referrer',
  appleWebApp:{capable:true,title:'Roundly',statusBarStyle:'black-translucent'},
  icons:{icon:'/favicon.svg',apple:'/icon-180.png'},
  robots:{index:false,follow:false}
}
export const viewport:Viewport={width:'device-width', initialScale:1,viewportFit:'cover',interactiveWidget:'resizes-content',themeColor:'#111119'}
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="zh-Hant" suppressHydrationWarning><body>{children}</body></html>
}
