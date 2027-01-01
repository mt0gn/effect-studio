let board=null,photoIndex=0,photoDrag
function picture(img){return {img,x:0,y:0,w:img.width,h:img.height,angle:0,lock:true,fx:-1,adjustments:{}}}
function boardState(){
 if(!board)return null
 return {...board,items:board.items.map(p=>({...p,img:rememberImage(p.img)}))}
}
function restoreBoard(s,index){
 board=s?{...s,items:s.items.map(p=>({...p,img:assets.get(p.img)}))}:null
 photoIndex=board?.items[index]?index:0
 if(board)buildBackground()
 if(photo)photoUI()
}
function startBoard(){
 if(!board)board={w:photo.width,h:photo.height,clear:true,color:'#ffffff',items:[{...picture(photo),x:photo.width/2,y:photo.height/2}]}
 return board.items[photoIndex]
}
function pose(g,p){
 g.translate(p.x,p.y);g.rotate(p.angle*Math.PI/180)
}
function drawPicture(c,p){
 const g=c.getContext('2d')
 g.save();g.scale(c.width/board.w,c.height/board.h);pose(g,p)
 g.scale(p.flipX?-1:1,p.flipY?-1:1)
 let img=p.img
 const cfg=pictureSettings(p)
 if(p.stack?.length||p.fx>=0||cfg.values[0]!==25||cfg.values[1]!==0){
  const f=effects[p.fx]||{raw:true},tmp=document.createElement('canvas')
  filter(tmp,Math.max(c.width,c.height),f,cfg.values,false,img,cfg)
  if(p.stack?.length)applyGraphics(tmp,p.stack)
  img=tmp
 }
 g.drawImage(img,-p.w/2,-p.h/2,p.w,p.h);g.restore()
}
function buildBackground(){
 const p=board.items[0]
 if(p.x===board.w/2&&p.y===board.h/2&&p.w===board.w&&p.h===board.h&&
    p.img.width===board.w&&p.img.height===board.h&&!p.angle&&!p.flipX&&!p.flipY&&p.fx===-1&&!p.stack?.length){
   photo=p.img
   $('info').textContent=board.w+' × '+board.h+' px'
   return
 }
 const c=makeLayer(board.w,board.h)

 drawPicture(c,board.items[0])
 c.naturalWidth=c.width;c.naturalHeight=c.height;c.hasAlpha=board.clear
 photo=c
 $('info').textContent=c.width+' × '+c.height+' px'
}
function fillBoard(c){
 if(!board||board.clear)return
 const g=c.getContext('2d')
 g.save();g.globalCompositeOperation='destination-over';g.fillStyle=board.color
 g.fillRect(0,0,c.width,c.height);g.restore()
}
function drawPhotos(c){
 if(board&&!original)for(const p of board.items.slice(1).filter(isShown))drawPicture(c,p)
}
function photoUI(){
 if(!photo)return
 const p=board?.items[photoIndex]||picture(photo)
 $('picList').replaceChildren(...(board?.items||[p]).map((v,i)=>new Option(i?'사진 '+i:'배경 사진',i)))
 $('picList').value=photoIndex
 $('canvasW').value=board?.w||photo.width;$('canvasH').value=board?.h||photo.height
 $('clearFill').checked=board?.clear??true;$('fillColor').value=board?.color||'#ffffff'
 $('picExtras').hidden=!photoIndex;$('picEffect').value=p.fx;pictureControls(p);photoGraphics()
 $('ratioLock').checked=p.lock
 for(const k of ['x','y','w','h','angle'])$('pic'+k).value=Math.round(p[k])
 for(const k of ['flipX','flipY'])$('pic'+k).setAttribute('aria-pressed',!!p[k])
}
function updatePicture(all=false){
 if(all||!photoIndex)buildBackground()
 original=false;photoUI();schedule()
}
function resizePic(p,w,h){
 p.w=Math.max(1,Math.min(100000,w));p.h=Math.max(1,Math.min(100000,h))
}
function fitPic(p,how){
 const a=p.img.width,b=p.img.height
 const z=how==='reset'?1:(how==='fit'?Math.min:Math.max)(board.w/a,board.h/b)
 Object.assign(p,{x:board.w/2,y:board.h/2,w:a*z,h:b*z,angle:0})
 if(how==='reset')p.flipX=p.flipY=false
}
function initPhotos(){
 $('fxTab').before(Object.assign(document.createElement('button'),{id:'photoTab',textContent:'사진'}))
 $('fx').insertAdjacentHTML('beforebegin',`<div id=photos hidden>
 <h2>사진 레이어</h2><div class=pair><select id=picList></select><button id=addPic>＋ 사진 추가</button></div>
 <input hidden type=file id=picFile accept="image/jpeg,image/png,image/webp,image/avif">
 <p>목록에서 사진을 선택하세요. 사진을 끌면 이동하고 모서리를 끌면 크기가 바뀝니다. 화면 밖 모서리는 민트색 점으로 표시되며 중심을 기준으로 크기를 조절합니다.</p>
 <div id=picExtras hidden><label>사진 효과 <select id=picEffect></select></label>
 <details open id=picDetails><summary>선택한 사진 세부 조정</summary><div id=picSettings></div><button id=picResetFx>이 효과만 초기화</button></details>
 <div class=trio><button id=picBack>뒤로</button><button id=picFront>앞으로</button><button id=delPic>삭제</button></div></div>
 <div class=pair>${['가로 위치','세로 위치','너비','높이','회전 °'].map((s,i)=>'<label>'+s+'<input type=number id=pic'+'xywh'.split('').concat('angle')[i]+'></label>').join('')}<label><input id=ratioLock type=checkbox> 비율 고정</label></div>
 <div class=pair><button id=picflipX>좌우 반전</button><button id=picflipY>상하 반전</button></div>
 <div class=trio><button id=picfit>맞추기</button><button id=piccover>채우기</button><button id=picreset>원래 크기</button></div>
 <h2>캔버스 · px</h2><div class=pair><label>너비<input id=canvasW type=number></label><label>높이<input id=canvasH type=number></label></div>
 <div class=pair><select id=canvasRatio><option value="">직접 입력</option><option>1:1</option><option>4:5</option><option>3:4</option><option>9:16</option><option>16:9</option><option>3:2</option><option>원본</option></select><button id=setCanvas>크기 적용</button></div>
 <div class=pair><label><input id=clearFill type=checkbox> 투명 배경</label><label>바탕색 <input type=color id=fillColor></label></div>
 <p>캔버스를 변경하면 사진은 중앙 기준으로 이동합니다. 부분 효과와 스티커, 종이 조각은 캔버스 비율을 따릅니다.</p></div>`)
 $('photoTab').onclick=()=>tab('photo')
 $('picEffect').add(new Option('원본',-1))
 effects.forEach((f,i)=>{if(!f.raw)$('picEffect').add(new Option(f.name,i))})
 $('picList').onchange=e=>{photoIndex=+e.target.value;photoUI();paint()}
 $('addPic').onclick=()=>$('picFile').click()
 $('picFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  if(!/^image\/(png|jpeg|webp|avif)$/.test(f.type))return notifyES('PNG, JPG, WebP, AVIF 사진을 선택하세요.')
  try{
   const img=new Image();img.src=await readURL(f);await img.decode()
   startBoard();const p=picture(img);fitPic(p,'fit');p.w*=.7;p.h*=.7
   photoIndex=board.items.push(p)-1;updatePicture();checkpoint()
  }catch{notifyES('사진을 열 수 없습니다.')}
 }
 $('picEffect').onchange=e=>{startBoard().fx=+e.target.value;updatePicture()}
 for(const [id,d] of [['picBack',-1],['picFront',1],['delPic',0]])$(id).onclick=()=>{
  if(!photoIndex||d&&(!board.items[photoIndex+d]||photoIndex+d===0))return
  const [p]=board.items.splice(photoIndex,1)
  if(d){photoIndex+=d;board.items.splice(photoIndex,0,p)}else photoIndex--
  updatePicture()
 }
 for(const k of ['x','y','w','h','angle'])$('pic'+k).onchange=e=>{
  const p=startBoard(),n=+e.target.value
  if(k==='w'||k==='h'){
   const z=Math.max(1,n)/p[k]
   resizePic(p,k==='w'||p.lock?p.w*z:p.w,k==='h'||p.lock?p.h*z:p.h)
  }else p[k]=n
  updatePicture()
 }
 $('ratioLock').onchange=e=>{startBoard().lock=e.target.checked}
 for(const k of ['flipX','flipY'])$('pic'+k).onclick=()=>{const p=startBoard();p[k]=!p[k];updatePicture()}
 for(const k of ['fit','cover','reset'])$('pic'+k).onclick=()=>{fitPic(startBoard(),k);updatePicture()}
 $('clearFill').onchange=e=>{startBoard();board.clear=e.target.checked;updatePicture(true)}
 $('fillColor').oninput=e=>{startBoard();board.clear=false;board.color=e.target.value;updatePicture(true)}
 $('canvasRatio').onchange=e=>{
  const [a,b]=e.target.value.split(':').map(Number)
  if(b)$('canvasH').value=Math.round(+$('canvasW').value*b/a)
  else if(e.target.value){const img=board?.items[0].img||photo;$('canvasW').value=img.width;$('canvasH').value=img.height}
 }
 $('setCanvas').onclick=()=>{
  const w=Math.round(+$('canvasW').value),h=Math.round(+$('canvasH').value)
  if(w<1||h<1||w*h>32000000||Math.max(w,h)>10000)return notifyES('한 변 1~10000px, 총 3200만 화소까지 가능합니다.')
  startBoard()
  for(const p of board.items){p.x+=(w-board.w)/2;p.y+=(h-board.h)/2}
  board.w=w;board.h=h;updatePicture(true)
 }
}
// Project off-canvas handles into the viewport without changing the model.
function visibleHandles(x,y,a,b,r,w,h,k,edges=false){
 const c=Math.cos(r),s=Math.sin(r),out=[]
 const pad=Math.min(10*k,w/4,h/4)
 const dirs=edges?[-1,0,1]:[-1,1]
 for(const i of dirs)for(const j of dirs){
  if(!i&&!j)continue
  const X=x+i*a*c-j*b*s,Y=y+i*a*s+j*b*c
  const u=Math.max(pad,Math.min(w-pad,X)),v=Math.max(pad,Math.min(h-pad,Y))
  out.push({i,j,x:u,y:v,inset:X<0||X>w||Y<0||Y>h})
 }
 return out
}
function paintHandles(g,handles,k){
 g.save();g.setLineDash([]);g.strokeStyle='#111';g.lineWidth=k
 for(const h of handles){
  g.fillStyle=h.inset?'#56ffba':'white'
  g.fillRect(h.x-5*k,h.y-5*k,10*k,10*k)
  g.strokeRect(h.x-5*k,h.y-5*k,10*k,10*k)
 }
 g.restore()
}
function hitHandle(handles,x,y,k){
 let hit,min=15*k
 for(const h of handles){
  const d=Math.hypot(x-h.x,y-h.y)
  if(d<min){hit=h;min=d}
 }
 return hit
}
function picHandles(p,k){
 return visibleHandles(p.x,p.y,p.w/2,p.h/2,p.angle*Math.PI/180,photo.width,photo.height,k)
}
function picGuide(){
 if(editing!=='photo'||original)return
 const p=board?.items[photoIndex]||{...picture(photo),x:photo.width/2,y:photo.height/2}
 const g=view.getContext('2d'),u=photo.width/(view.clientWidth||view.width)
 g.save();g.scale(view.width/photo.width,view.height/photo.height);g.save();pose(g,p)
 g.strokeStyle='#56ffba';g.lineWidth=u;g.strokeRect(-p.w/2,-p.h/2,p.w,p.h)
 g.restore();paintHandles(g,picHandles(p,u),u)
 g.restore()
}
function movePic(e,start,b){
 const p=startBoard(),x=(e.clientX-b.left)*board.w/b.width,y=(e.clientY-b.top)*board.h/b.height
 const r=p.angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r)
 if(start){
  const hit=hitHandle(picHandles(p,board.w/b.width),x,y,board.w/b.width)
  photoDrag={...p,X:x,Y:y,i:hit?.i,j:hit?.j,size:!!hit,inset:hit?.inset}
  return
 }
 const d=photoDrag;if(!d)return
 const dx=x-d.X,dy=y-d.Y
 if(d.size){
  let w=Math.max(1,d.w+d.i*(dx*c+dy*s)),h=Math.max(1,d.h+d.j*(dy*c-dx*s))
  if(d.inset){
   const factor=Math.max(1,d.w/board.w,d.h/board.h)
   w=Math.max(1,d.w+(w-d.w)*factor);h=Math.max(1,d.h+(h-d.h)*factor)
  }
  if(p.lock){const z=(w*d.w+h*d.h)/(d.w*d.w+d.h*d.h);w=d.w*z;h=d.h*z}
  resizePic(p,w,h)
  const a=(p.w-d.w)*d.i/2,f=(p.h-d.h)*d.j/2
  if(!d.inset){p.x=d.x+a*c-f*s;p.y=d.y+a*s+f*c}
 }else{p.x=d.x+dx;p.y=d.y+dy}
 updatePicture()
}

function pictureDefaults(f){
 return {
  values:[...(f?.values||[25,0,0,0])],print:{...printDefaults},grain:{...grainDefaults},
  tint:f?.tint,vignette:46,dotSize:19,dotAngle:45,
  threshold:f?.settings?.[0],pixels:f?.settings?.[3],spread:24,softness:10,
  x:50,y:50,radius:35,power:90,local:true
 }
}
function layerEffect(p){
 if(p.fx==='press')return effects.find(f=>f.print==='press')
 return effects[p.fx]
}
function pictureSettings(p){
 return p.adjustments?.[p.fx]||pictureDefaults(layerEffect(p))
}
function migratePictures(s){
 for(const p of s.board?.items.slice(1)||[]){
  if(p.adjustments||p.fx<0)continue
  const f=effects[p.fx],a=pictureDefaults(f)
  a.print={...s.print};a.grain={...s.grain}
  ;[a.dotSize,a.dotAngle,a.vignette]=s.settings
  if(f.night&&s.effect===f.name)a.tint=s.tint
  p.adjustments={[p.fx]:a}
 }
}
function pictureControls(p,prefix='pic'){
 const panel=$(prefix+'Settings')
 panel.replaceChildren()
 if(prefix==='pic'&&!photoIndex)return
 const f=layerEffect(p),a=pictureSettings(p)
 function change(){
  p.adjustments??={}
  p.adjustments[p.fx]=a
  schedule()
 }
 function range(obj,k,name,max=100,min=0){
  const el=slider(prefix+'Settings',name,max,min)
  el.id=prefix+'Adjust-'+k
  setRange(el,obj[k])
  el.oninput=()=>{setRange(el,el.value);obj[k]=+el.value;change()}
 }
 if(f?.night){
  const label=document.createElement('label'),color=document.createElement('input')
  color.type='color';color.value=a.tint;label.append('필름 색상 ',color);panel.append(label)
  color.oninput=()=>{a.tint=color.value;change()}
  range(a,'vignette','가장자리 어둡게')
 }
 if(p.fx==='dots'){range(a,'dotSize','망점 간격',50,4);range(a,'dotAngle','망점 각도',90)}
 if(f?.dots){range(a,'dotSize','망점 간격',50,4);range(a,'dotAngle','망점 각도',90)}
 if(f?.lut){
  const label=document.createElement('label'),local=document.createElement('input')
  local.type='checkbox';local.checked=a.local;label.append(local,'온도 중심에만 노출·대비 적용');panel.append(label)
  local.onchange=()=>{a.local=local.checked;change()}
  for(const field of [['x','중심 가로'],['y','중심 세로'],['radius','반경',100,2],['power','온도'],['threshold','온도 기준'],['pixels','픽셀 크기',20],['spread','열 확산'],['softness','경계 블러']])range(a,...field)
 }
 if(f?.print){
  for(const field of printFields)if((f.print==='mono')===['softBlur','monoContrast'].includes(field[0]))range(a.print,...field)
 }else if(f?.grain){
  for(const field of grainFields)range(a.grain,...field)
 }
 range(a.values,0,'노출')
 if(!f?.grain)range(a.values,1,f?.print?'원본 대비':'대비')
 if(f&&!f.print&&!f.grain){
  range(a.values,2,'빛 번짐');range(a.values,3,'필름 입자')
 }
 $(prefix+'ResetFx').onclick=()=>{
  if(p.adjustments)delete p.adjustments[p.fx]
  pictureControls(p,prefix);schedule()
 }
}
