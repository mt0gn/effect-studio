let points=[],strokes=[],mode=0,selected=0,placing=false
let thresholdEl,pixels,spread,softness,brush,hardness,flow,radius,power
const historyHeat=[]
const defaultPoint=()=>({x:.5,y:.5,radius:35,power:90})
function rememberHeat(){
  historyHeat.push({points:structuredClone(points),selected,strokes:strokes.slice()})
  if(historyHeat.length>45)historyHeat.shift()
  $('undo').disabled=false
}
function pointUI(){
  $('pointList').replaceChildren(...points.map((p,i)=>new Option('포인트 '+(i+1),i)))
  $('pointList').selectedIndex=selected
  $('pointParams').hidden=$('delPoint').disabled=!points.length
  if(points[selected]){
    setRange(radius,points[selected].radius)
    setRange(power,points[selected].power)
  }
  $('undo').disabled=!historyHeat.length
  $('addPoint').textContent=placing?'취소':'＋ 추가'
  $('hint').textContent=mode===0?(placing||!points.length?'사진을 눌러 새 포인트를 놓으세요.':'사진을 눌러 선택한 포인트를 옮기세요. 여러 곳은 ＋ 추가를 사용하세요.') :
    mode===3?'칠한 부분을 지워 원래 온도로 되돌립니다.':'바깥 원은 브러시 크기, 안쪽 점선은 진하게 칠해지는 범위입니다.'
}
function tool(m){
  mode=m;placing=false
  Array.from($('tools').children).forEach((b,i)=>b.setAttribute('aria-pressed',m===i))
  $('pointsPanel').hidden=m!==0
  $('brushParams').hidden=m===0
  $('cursor').hidden=true
  pointUI()
}
function scopeTip(){
  $('scopeTip').textContent=$('scope').value==='local'?'포인트와 가열한 곳에만 노출·대비를 적용합니다.':'배경까지 노출·대비를 적용합니다.'
}
function initHeat(){
  radius=slider('pointParams','포인트 반경',100,2)
  power=slider('pointParams','온도')
  brush=slider('brushParams','브러시 크기',70,1)
  hardness=slider('brushParams','경도')
  flow=slider('brushParams','강도',100,1)
  spread=slider('heatParams','열 확산')
  softness=slider('heatParams','경계 블러')
  thresholdEl=slider('heatParams','온도 기준')
  pixels=slider('heatParams','픽셀 크기',20)
  for(const [el,key] of [[radius,'radius'],[power,'power']]){
    el.onpointerdown=rememberHeat;el.onkeydown=rememberHeat
    el.oninput=()=>{points[selected][key]=+el.value;setRange(el,el.value);schedule()}
  }
  for(const el of [brush,hardness,flow]){
    el.oninput=()=>{setRange(el,el.value);cursorAt(.5,.5)}
    el.onchange=()=>{$('cursor').hidden=true}
  }
  $('scope').onchange=()=>{scopeTip();schedule()}
  $('showPts').onchange=paint
  $('pointList').onchange=()=>{selected=+$('pointList').value;placing=false;pointUI();paint()}
  $('addPoint').onclick=()=>{placing=!placing;pointUI()}
  $('delPoint').onclick=()=>{
    rememberHeat();points.splice(selected,1);selected=Math.max(0,selected-1);placing=false;pointUI();schedule()
  }
  $('undo').onclick=()=>{
    const state=historyHeat.pop()
    if(!state)return
    ;({points,selected,strokes}=state)
    placing=false;pointUI();schedule()
  }
  Array.from($('tools').children).forEach((b,i)=>b.onclick=()=>{tool(i);paint()})
  view.addEventListener('pointermove',e=>{
    const b=view.getBoundingClientRect()
    cursorAt((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height)
  })
  for(const name of ['pointerleave','pointercancel','pointerup']){
    view.addEventListener(name,e=>{if(name!=='pointerup'||e.pointerType!=='mouse')$('cursor').hidden=true})
  }
}
function setupHeat(f,keep){
  $('thermal').hidden=!f.lut
  $('cursor').hidden=true
  if(!keep){
    points=[defaultPoint()];selected=0;strokes=[];historyHeat.length=0
    $('scope').value='local'
    for(const [el,v] of [[brush,16],[hardness,20],[flow,55],[spread,24],[softness,10]])setRange(el,v)
    tool(0);scopeTip()
  }
  if(!f.lut)return
  $('ramp').style.background='linear-gradient(to right,'+f.colors.map(c=>'#'+c).join(',')+')'
  setRange(thresholdEl,f.settings[0]);setRange(pixels,f.settings[3])
}
function cursorAt(x,y){
  const el=$('cursor')
  el.hidden=$('hideBG').checked||!mode||original||editing||!effects[active].lut
  if(el.hidden)return
  const b=view.getBoundingClientRect(),stage=$('stage').getBoundingClientRect()
  el.style.left=b.left-stage.left+x*b.width+'px'
  el.style.top=b.top-stage.top+y*b.height+'px'
  el.style.width=el.style.height=Math.min(b.width,b.height)*brush.value/100+'px'
  el.firstChild.style.width=el.firstChild.style.height=hardness.value+'%'
}
function guides(){
  const enabled=effects[active].lut&&!original&&!editing
  if(!enabled)$('cursor').hidden=true
  if(!enabled||mode||!$('showPts').checked)return
  const g=view.getContext('2d'),w=view.width,h=view.height,k=w/(view.clientWidth||w)
  g.save()
  points.forEach((p,i)=>{
    const x=p.x*w,y=p.y*h
    g.beginPath();g.arc(x,y,9*k,0,Math.PI*2)
    g.fillStyle=i===selected?'#55ffb4':'white';g.fill()
    g.strokeStyle='#111';g.lineWidth=k;g.stroke()
    g.fillStyle='#111';g.textAlign='center';g.textBaseline='middle';g.font='bold '+11*k+'px Arial'
    g.fillText(i+1,x,y)
  })
  g.restore()
}
function heatMove(u,v,start){
  if(start)rememberHeat()
  if(!mode){
    if(start){
      const hit=points.findIndex(p=>Math.hypot((u-p.x)*view.clientWidth,(v-p.y)*view.clientHeight)<14)
      if(placing||!points.length){selected=points.push(defaultPoint())-1;placing=false}
      else if(hit>=0)selected=hit
      pointUI()
    }
    const p=points[selected]
    if(p){p.x=u;p.y=v}
  }else{
    cursorAt(u,v)
    if(start)strokes.push({mode,width:+brush.value,hard:+hardness.value,flow:+flow.value,path:[]})
    strokes.at(-1)?.path.push([u,v])
  }
  schedule()
}
const makeLayer=(w,h)=>{
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
let brushCache
function brushMap(w,h){
  const s=Math.min(w,h)
  let cache=brushCache
  if(!cache||cache.c.width!==w||cache.c.height!==h||cache.done.some((stroke,i)=>strokes[i]!==stroke)){
    cache=brushCache={c:makeLayer(w,h),done:[]}
  }
  const g=cache.c.getContext('2d')
  // Only bake finished strokes. Undo invalidates the cached prefix.
  const preview=makeLayer(w,h),p=preview.getContext('2d')
  for(let i=cache.done.length;i<strokes.length;i++){
    const stroke=strokes[i],last=i===strokes.length-1
    const dest=last?p:g
    if(last)p.drawImage(cache.c,0,0)
    const radius=s*stroke.width/200,soft=1-stroke.hard/100
    const src=makeLayer(w,h),a=src.getContext('2d')
    a.lineCap=a.lineJoin='round'
    a.lineWidth=Math.max(1,2*radius*(1-.48*soft))
    a.strokeStyle=stroke.mode===2?'blue':'red'
    a.beginPath()
    for(const [x,y] of stroke.path)a.lineTo(x*w,y*h)
    const [x,y]=stroke.path.at(-1)
    a.lineTo(x*w+.01,y*h);a.stroke()
    dest.save()
    if(stroke.mode===3)dest.globalCompositeOperation='destination-out'
    dest.globalAlpha=stroke.flow/100
    if(soft)dest.filter='blur('+radius*soft*.285+'px)'
    dest.drawImage(src,0,0)
    dest.restore()
    if(!last)cache.done.push(stroke)
  }
  return cache.done.length===strokes.length?cache.c:preview
}
function heatMap(W,H,thumb,individual){
  const scale=Math.min(1,900/Math.max(W,H))
  const w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale)),s=Math.min(w,h)
  const c=makeLayer(w,h),g=c.getContext('2d')
  const diffusion=(individual?individual.spread:thumb?24:+spread.value)/100
  for(const p of individual?[{...individual,x:individual.x/100,y:individual.y/100}]:thumb?[defaultPoint()]:points){
    const x=p.x*w,y=p.y*h,r=p.radius*s/100*(1+diffusion*.65)
    const ramp=g.createRadialGradient(x,y,0,x,y,r)
    ramp.addColorStop(0,'red');ramp.addColorStop(.24,'rgba(255,0,0,.91)')
    ramp.addColorStop(.62,'rgba(255,0,0,.36)');ramp.addColorStop(1,'rgba(255,0,0,0)')
    g.globalAlpha=p.power/100;g.fillStyle=ramp;g.fillRect(x-r,y-r,r*2,r*2)
  }
  g.globalAlpha=1
  if(!individual&&!thumb&&strokes.length)g.drawImage(brushMap(w,h),0,0)
  const result=makeLayer(W,H),out=result.getContext('2d',{willReadFrequently:true})
  const blur=(individual?individual.softness:thumb?10:+softness.value)*s*.00048
  if(diffusion){
    out.filter='blur('+s*diffusion*.08/scale+'px)'
    out.globalAlpha=diffusion*.75
    out.drawImage(c,0,0,W,H)
  }
  out.globalAlpha=1
  out.filter=blur?'blur('+blur/scale+'px)':'none'
  out.drawImage(c,0,0,W,H)
  return out.getImageData(0,0,W,H).data
}
