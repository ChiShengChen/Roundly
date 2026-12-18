// Original pixel sprites for the speaking seats. Shapes are drawn on integer grids.
import sharp from 'sharp'
import fs from 'node:fs/promises'
const ink='#191434',white='#fff8e9'
let shapes=''
let seed=8079
const rnd=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n)
function box(x,y,w,h,c){shapes+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'}
function line(x,y,w,c){box(x,y,w,1,c)}
function round(x,y,w,h,r,c){
  box(x+r,y,w-2*r,h,c);box(x,y+r,w,h-2*r,c)
  for(let i=1;i<r;i++){
    const n=Math.ceil(r-Math.sqrt(r*r-(r-i)**2))
    line(x+n,y+i,w-2*n,c);line(x+n,y+h-i-1,w-2*n,c)
  }
}
function mirror(x,y,w,h,c){box(x,y,w,h,c);box(40-x-w,y,w,h,c)}
function sparkle(x,y,c,l=2){
  box(x,y-l,1,2*l+1,c);line(x-l,y,2*l+1,c)
  if(l>2)box(x-1,y-1,3,3,c)
}
function svg(w,h){return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" shape-rendering="crispEdges">'+shapes+'</svg>'}
async function save(name,w,h){
  await sharp(Buffer.from(svg(w,h))).png({compressionLevel:9}).toFile('public/'+name+'.png')
  shapes=''
}
function seat(i){
  const [base,bright,dim,shadow,inner]=[
    ['#ff984c','#ffd084','#ea5c32','#9c3d38','#ff695f'],
    ['#b28aff','#e4c6ff','#8b5bd9','#633b9f','#ff96bd'],
    ['#53dfbd','#b1ffe6','#1eb4ac','#14718a','#ffb383'],
    ['#ffcf55','#fff49f','#ee952b','#b7562f','#ffad79'],
    ['#6bb8ff','#c0f0ff','#5576de','#3d3e97','#ff8ab2'],
    ['#ff8fb3','#ffd2e0','#d65395','#943580','#ffbb96']
  ][i]
  const fox=i%3===0, cat=i%3===1
  // Torso and neck
  round(7,25,26,15,6,ink);round(9,26,22,13,6,dim)
  round(11,29,18,11,4,base);round(15,32,10,8,3,bright)
  if(fox||cat){
    for(let j=0;j<13;j++){
      const x=cat?6:5
      mirror(x,4+j,Math.min(6+j,16),1,ink)
      if(j>1)mirror(x+2,4+j,Math.min(j+1,11),1,bright)
      if(j>2)mirror(x+2,4+j,Math.min(j,10),1,base)
      if(j>4)mirror(x+4,4+j,j-4,1,shadow)
      if(j>5)mirror(x+4,4+j,j-5,1,inner)
    }
    // Face
    round(4,11,32,23,8,ink);round(6,12,28,20,7,shadow)
    round(6,12,28,18,6,dim);round(7,12,26,16,5,base)
    box(7,13,26,4,base);box(10,12,20,3,base)
    line(14,12,12,bright);line(12,13,4,bright)
    box(14,10,12,2,ink);line(13,11,14,ink)
    if(fox){
      round(7,23,26,8,4,'#ffdeaa')
      round(9,24,22,6,3,white)
      mirror(7,22,4,4,'#ffdeaa');mirror(8,23,5,3,white)
      box(18,21,4,6,white)
      mirror(11,17,4,1,bright)
      mirror(14,18,2,1,bright)
      box(18,23,4,2,ink);box(19,25,2,1,ink)
      mirror(17,26,2,1,ink)
      // Brown-tipped ears and headphones
      mirror(5,4,6,2,ink);mirror(7,6,4,1,shadow)
      mirror(5,12,2,7,ink);mirror(6,10,2,4,ink)
      mirror(4,16,3,4,'#52426d')
      mirror(2,18,6,10,ink);mirror(1,20,2,6,ink)
      mirror(4,19,3,8,'#473c71');mirror(3,20,2,5,'#6d629d');mirror(4,20,1,4,'#a395d7')
      mirror(7,20,1,6,'#332655')
      box(29,26,2,3,ink);box(25,28,5,1,ink);box(24,27,3,2,ink)
      mirror(13,32,2,3,'#6c618d');box(16,33,8,2,'#493357')
    }else{
      box(18,12,2,3,dim);box(21,12,2,2,dim)
      round(14,23,12,6,3,bright)
      line(19,23,2,ink);line(17,25,2,ink);line(21,25,2,ink);line(19,24,2,ink)
      box(19,25,2,2,'#ec7091');line(19,27,2,ink)
      mirror(3,23,4,1,ink);mirror(2,26,5,1,ink)
      mirror(3,27,2,1,ink)
      sparkle(28,14,shadow,4);sparkle(28,13,'#ffda58',4)
      box(27,12,2,2,'#fffbbd')
      box(14,32,12,2,'#6f38a3');box(18,33,4,3,'#ffce4e');line(19,33,2,'#fffac4')
    }
    // Enamel eyes and blush
    mirror(12,20,4,4,ink);mirror(13,19,2,5,ink);mirror(13,20,1,1,white)
    mirror(10,24,4,2,fox?'#ff8b6e':'#ff92b1');mirror(11,24,2,1,fox?'#ffab82':'#ffc1d6')
  }else{
    box(22,4,2,8,ink);box(23,4,1,6,base)
    round(20,1,6,6,2,ink);box(21,2,4,4,'#ffe278');box(22,2,2,2,white)
    mirror(1,16,7,11,2===i?ink:shadow);mirror(2,17,5,8,dim);mirror(2,18,2,5,base)
    round(4,8,32,25,7,ink);round(6,10,28,21,5,dim)
    round(6,10,28,19,5,base);round(7,10,26,16,5,bright)
    round(7,12,26,16,5,base);line(12,10,10,white);line(9,12,3,white)
    round(8,14,24,14,5,shadow);round(8,15,24,13,4,ink)
    round(10,16,20,10,3,'#192849')
    mirror(13,18,3,5,base);mirror(14,18,2,4,bright)
    mirror(11,23,3,1,'#fa92af');mirror(18,23,1,1,bright);line(19,24,2,bright)
    line(17,30,6,shadow)
    box(14,33,12,5,shadow);box(15,33,10,3,ink);box(16,34,4,1,bright);box(21,34,2,1,'#ffe97f')
  }
  round(5,32,10,8,3,ink);round(25,32,10,8,3,ink)
  mirror(7,34,6,5,dim);mirror(7,34,6,3,fox?white:bright)
  mirror(8,33,4,2,fox?white:bright);mirror(7,36,6,2,fox?'#ffd8a3':base)
}
for(let i=0;i<6;i++){seat(i);await save('seat'+i,40,40)}
// A silver stargazer with a midnight visor, orbiting spark and ice-blue eyes.
function grok(){
  const ice='#b2f2ff',silver='#dce7ff',rim='#8898c7',shade='#4c5989',glow='#52cde6'
  round(8,26,24,14,5,ink);round(10,28,20,12,4,rim);round(11,30,18,10,3,silver)
  round(13,30,14,7,3,shade);round(16,31,8,6,2,ink);line(18,34,4,glow);box(19,33,2,3,ice)
  mirror(1,14,6,12,ink);mirror(2,16,4,8,rim);mirror(2,17,2,5,ice)
  round(4,5,32,28,10,ink);round(6,7,28,24,9,rim)
  round(6,7,28,22,9,silver);round(8,7,24,18,7,'#fafaff')
  line(14,8,11,silver);line(11,10,5,silver)
  round(7,12,26,17,6,shade);round(7,13,26,15,6,ink);round(9,14,22,12,5,'#202945')
  line(12,14,11,'#3f4d77');line(10,15,6,'#344363')
  mirror(12,18,4,5,glow);mirror(13,17,3,5,ice);mirror(13,18,2,2,white)
  mirror(11,23,4,1,'#a492ef');mirror(18,22,1,1,ice);line(19,23,2,ice)
  line(16,29,8,white);line(18,30,4,ice)
  mirror(5,34,10,6,ink);mirror(7,33,6,7,ink);mirror(7,35,6,4,rim)
  mirror(7,35,6,3,silver);mirror(8,34,4,2,white)
  sparkle(31,8,ink,6);sparkle(31,7,glow,5);sparkle(31,7,ice,4);box(30,6,2,2,white)
  sparkle(7,8,ice,2)
}
grok();await save('seat6',40,40)
function skyline(){
  const W=780,H=120
  shapes+='<defs><linearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#191740"/><stop offset="34%" stop-color="#38317a"/><stop offset="57%" stop-color="#7751b5"/><stop offset="71%" stop-color="#e587ab"/><stop offset="80%" stop-color="#f7ac92"/><stop offset="100%" stop-color="#6c4b96"/></linearGradient></defs>'
  box(0,0,W,H,'url(#sky)')
  // Scattered pinpricks of light.
  for(let n=0;n<265;n++)box(rnd(W),rnd(76),1,1,['#635399','#8a7eda','#9480dd','#cdc2f8','#7870bf'][rnd(5)])
  for(const [x,y] of [[311,49],[372,26],[345,34],[484,31],[465,46],[292,23],[433,19],[521,27],[250,19],[591,46],[161,20],[546,11],[190,39],[403,43],[657,21],[705,45]]){
    sparkle(x,y,'#b2aaff',2);box(x,y,1,1,'#fffacb')
  }
  for(let k=0;k<3;k++){let x=[448,272,578][k],y=[29,44,28][k]
    for(let n=0;n<11;n++)line(x+2*n,y-n,2,['#ffcbea','#b3afff','#9383e5','#6c5baf','#564399'][Math.min(4,Math.floor(n/2))])
  }
  for(let j=0;j<46;j++){
    let x=rnd(W),y=45+rnd(31),w=15+rnd(45)
    const c=y<57?'#544597':'#8657b4'
    line(x-9,y+1,w+16,c);box(x,y-1,w,2,c)
    box(x+w*.3|0,y-3,w*.45|0,2,c);line(x+5,y+2,w-1,y<58?'#8060b7':'#bc72bb')
  }
  // Pixel crescent
  for(let y=-13;y<=13;y++)for(let x=-13;x<=13;x++){
    const d=x*x+y*y
    if(d<=98 && ((x-5)**2+(y+4)**2>81))box(288+x,41+y,1,1,d>83?'#ffcf89':'#fff1be')
  }
  for(let layer=0;layer<3;layer++){
    let x=0
    while(x<W){
      const w=4+rnd(11)+layer*5
      const h=6+rnd(24+layer*7)
      const y=87+layer*14-h
      const f=[['#714f9e','#664a99'],['#49367e','#47377e'],['#292654','#24214a']][layer][rnd(2)]
      const side=['#58418a','#382e6a','#201e43'][layer]
      box(x,y,w,h+12,f);box(x,y,Math.floor(w*.31),h+12,side)
      if(rnd(3)===0)box(x+2,y-3,w-4,4,f)
      if(rnd(4)===0){box(x+4,y-8,1,8,f);box(x+4,y-9,1,1,'#ff8e96')}
      const color=['#9671c3','#896cc1','#44437f'][layer]
      for(let yy=y+3;yy<107;yy+=3+layer)for(let xx=x+2;xx<x+w-1;xx+=3+layer){
        const r=rnd(11)
        if(r<6)box(xx,yy,layer>0?2:1,layer===2?2:1,r===0?'#ffc995':r===1?'#ef92af':r===2?'#8da8f7':color)
      }
      x+=w+1+rnd(3)
    }
  }
  // Stepped tower, right of the table.
  let x=465
  box(x-6,81,13,22,'#282051')
  for(let n=0;n<7;n++){
    let y=77-5*n
    box(x-5,y,11,4,'#302963');box(x-4,y+4,9,1,'#2d2652')
    line(x-4,y,8,'#82c0ef');line(x-4,y,3,'#b1ddff');line(x+3,y,2,'#685797')
  }
  box(x-2,42,5,5,'#352e5d');box(x,34,1,9,ink);box(x,34,1,2,'#ff9f8c')
  // Rail, terrace
  box(0,94,W,4,'#1a1638');line(0,94,W,'#845992');line(0,95,W,'#4e3967')
  for(let x=6;x<W;x+=23){box(x,98,3,20,ink);box(x,98,1,20,'#564275')}
  box(0,113,W,8,'#191832');box(0,112,W,2,'#563963')
  for(let k=0;k<2;k++){
    let start=k===0?243:487
    for(let n=0;n<62;n++){
      const x=start+rnd(52),y=109-rnd(16)
      round(x,y,5+rnd(6),7+rnd(10),3,['#221e4b','#32285c','#47387c','#312862'][rnd(4)])
    }
    for(let n=0;n<80;n++)line(start+rnd(55),104+rnd(10),2,'#544591')
  }
}
skyline();await save('night',780,120)
function desk(){
  for(let y=0;y<28;y++){
    const indent=82-Math.round(Math.sqrt(1-((y-29)/30)**2)*82)
    line(indent,y,164-indent*2,'#161630')
    if(y>=2){
      const ii=84-Math.round(Math.sqrt(1-((y-31)/30)**2)*82)
      line(ii,y,164-ii*2,y<4?'#f7b284':y<7?'#be6b64':'#83465d')
      if(y>8)line(ii+2,y,160-ii*2,'#a55b66')
    }
  }
  for(let n=0;n<50;n++){const y=7+rnd(21);line(35+rnd(87),y,rnd(10)+2,rnd(2)?'#bd666a':'#914e60')}
  // Plate shadows
  round(27,16,29,4,2,'#754052');round(66,19,34,4,2,'#6a3e56');round(109,15,25,4,2,'#734051')
  // Apricot mug on a coaster.
  round(33,6,8,8,2,ink);box(34,8,5,4,'#ffa668');box(35,9,4,2,'#924f5b')
  round(38,4,13,13,3,ink);round(40,5,9,10,2,'#f79453');box(40,6,8,7,'#ffd086')
  box(41,6,7,2,'#693748');box(41,9,2,3,white)
  // Laptop with a star sticker
  round(68,2,29,17,2,ink);box(70,4,25,14,'#605a9d');line(70,4,25,'#b6aceb');box(70,16,25,2,'#484481')
  box(66,18,33,3,ink);line(68,19,29,'#bdb0fd');sparkle(82,10,'#ffe8a6',3)
  // Spiral notepad and pen
  round(109,8,20,9,2,ink);box(111,9,16,6,'#ffe2ba');line(111,15,16,'#baa0be')
  for(let i=0;i<4;i++)box(113+3*i,7,1,3,'#3c325e')
  line(113,11,8,'#b5899d');line(113,13,11,'#b5899d')
  for(let i=0;i<5;i++){box(128+i,15-i*2,3,3,ink);box(129+i,15-i*2,1,2,'#69dacc')}
}
desk();await save('desk',164,28)
function icon(){
  round(2,4,28,21,6,'#b3a0ff')
  box(7,23,9,3,'#b3a0ff');box(7,26,6,2,'#b3a0ff');box(7,28,3,2,'#b3a0ff')
  line(9,4,14,'#e7dcff');line(6,6,9,'#d5caff')
  box(7,12,4,5,ink);box(14,12,4,5,ink);box(21,12,4,5,ink)
}
icon(); await fs.writeFile('public/favicon.svg',svg(32,32))
shapes='';box(0,0,48,48,'#17142f')
shapes+='<g transform="translate(8 8)">';icon();shapes+='</g>'
for(const size of [192,512,180]){
  await sharp(Buffer.from(svg(48,48))).resize(size,size,{kernel:'nearest'}).png().toFile('public/icon-'+size+'.png')
}
