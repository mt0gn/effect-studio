const $=id=>document.getElementById(id)
let photo, active=0, original=false
const view=$('view'), base=document.createElement('canvas')
function slider(parent,name,max=100,min=0){
  const label=document.createElement('label')
  label.innerHTML=name+'<output></output><input type="range" min="'+min+'" max="'+max+'">'
  $(parent).append(label)
  const input=label.lastChild
  input.oninput=()=>{label.firstElementChild.value=input.value; schedule()}
  return input
}
const inputs=['노출','대비','빛 번짐','필름 입자'].map(n=>slider('controls',n))

const dotSize=slider('dots','망점 간격',50,4), dotAngle=slider('dots','망점 각도',90,0)
const vignette=slider('night','가장자리 어둡게')
function setRange(el,v){
  el.value=v
  el.parentNode.firstElementChild.value=el.value
}
const plus='M-100 0H100 M0 -100V100'
const ring='M-78 0A78 78 0 1 0 78 0A78 78 0 1 0 -78 0'
const split='M-100 0H-46 M46 0H100 M0 -100V-46 M0 46V100'
const ticks='M-12 0H12 M0 -12V12 M-60 -6V6 M60 -6V6 M-6 -60H6 M-6 60H6'
const shapes=[
  ['없음','M-48 48L48 -48'],['와이드','M-100 0H100 M0 -55V55'],['정십자',plus],
  ['가로선','M-100 0H100'],['원형',ring+split+ticks.slice(0,ticks.indexOf(' M-60'))],['이중 원',ring+split+ticks+'M-56 0A56 56 0 1 0 56 0A56 56 0 1 0 -56 0'],
  ['눈금',split+ticks+'M-90 -9V9 M90 -9V9 M-9 90H9 M-9 -90H9'],
  ['브래킷',ticks+'M-90 -52V-90H-52 M52 -90H90V-52 M90 52V90H52 M-52 90H-90V52'],
  ['정밀',ring+split+ticks+'M-42 -24V-42H-24 M24 -42H42V-24 M42 24V42H24 M-24 42H-42V24']
]
let editing=false
function tab(on){
  $('colorCursor').hidden=true
  editing=on;$("photos").hidden=on!=="photo";$("photoTab").setAttribute("aria-pressed",on==="photo");if(on==="photo")photoUI()
  paperDrag=null;freeDrawing=false
  $('collage').hidden=on!=='paper'
  $('paperTab').setAttribute('aria-pressed',on==='paper')
  if(on==='paper')paperUI()
  switchLayout()
  $('fx').hidden=!!on;$('stickers').hidden=on!==true
  $('regions').hidden=on!=='region'
  $('regionTab').setAttribute('aria-pressed',on==='region')
  $('fxTab').setAttribute('aria-pressed',!on)
  $('stTab').setAttribute('aria-pressed',on===true)
  document.querySelector('aside').scrollTop=0
  if(innerWidth<=780)document.querySelector('aside').scrollIntoView()
  if(original)schedule();else paint()
  if(on==="region")syncRegionLibrary(boxes[boxIndex])
}
$('fxTab').onclick=()=>tab(false)
$('stTab').onclick=()=>tab(true)
$('tint').oninput=schedule
for(const [parent,id] of [['swatches','tint'],['inks','ink']]){
  $(parent).style.cssText='display:flex;gap:8px;margin-top:10px'
  for(const color of ['#86ff99','#23ff31','#21ff9c','#ff3038','#ffc248','#50baff','#ffffff','#111111']){
    const b=document.createElement('button')
    b.style.cssText='background:'+color+';padding:0;width:24px;height:24px;border-radius:50%'
    b.title=color;b.onclick=()=>{$(id).value=color;$(id).oninput()}
    $(parent).append(b)
  }
}
function colorHeat(ctx,w,h,f,values,thumb,source,individual){
  const threshold=individual?individual.threshold:thumb?f.settings[0]:+thresholdEl.value, pixel=individual?individual.pixels:thumb?f.settings[3]:+pixels.value
  const scale=Math.min(1,(pixel?1000/pixel:1600)/Math.min(w,h),(heatDragging&&ctx.canvas===base?760:2400)/Math.max(w,h))
  const layer=document.createElement('canvas')
  const W=layer.width=Math.max(1,Math.round(w*scale)),H=layer.height=Math.max(1,Math.round(h*scale))
  const s=Math.min(W,H),g=layer.getContext('2d',{willReadFrequently:true})
  g.imageSmoothingQuality='high'
  g.drawImage(source,0,0,W,H)
  g.filter='blur('+Math.max(.65,s*.004)+'px)'
  g.drawImage(layer,0,0)
  g.filter='none'
  const frame=g.getImageData(0,0,W,H),d=frame.data
  const local=individual?individual.local:thumb||$('scope').value==='local'
  const mask=heatMap(W,H,thumb,individual)
  const gain=2**((values[0]-25)/28),slope=.8+values[1]*.026
  let noise=1234
  for(let i=0;i<d.length;i+=4){
    const l=(d[i]*.24+d[i+1]*.67+d[i+2]*.09)/255
    const alpha=mask[i+3]/255
    const heat=mask[i]/255*alpha,cold=mask[i+2]/255*alpha
    const baseTone=.018+.20*l
    const adjusted=(l*gain-threshold/100)*slope+.48
    noise=(Math.imul(noise,1664525)+1013904223)>>>0
    const detail=.24*(l-.4)+.23*(noise/4294967296-.5)
    const strength=heat*(1+(.35*detail)*(1-heat))
    const hot=Math.max(.08,Math.min(1,.48+.38*adjusted+.20*l))
    const t=local?baseTone+(hot-baseTone)*strength-cold*baseTone:
      adjusted*(1-heat-cold)+heat*hot+cold*.065*l
    const rgb=f.lut[Math.max(0,Math.min(1023,Math.round(t*1023)))]
    d[i]=rgb[0];d[i+1]=rgb[1];d[i+2]=rgb[2]
  }
  g.putImageData(frame,0,0)
  ctx.save()
  ctx.clearRect(0,0,w,h)
  ctx.imageSmoothingEnabled=!pixel
  ctx.drawImage(layer,0,0,w,h)
  ctx.restore()
}
function select(i,reset=false){
  const keep=!reset && effects[active].lut && effects[i].lut
  $('backgroundMode').value='effect'
  active=i;original=false
  const f=effects[i]
  setupHeat(f,keep)
  $('night').hidden=!f.night
  $('dots').hidden=!f.dots
  $('adjust').hidden=!!f.raw
  $('grainSettings').hidden=!f.grain
  $('controls').hidden=!!(f.grain||f.print)
  printUI('printPanel',printInputs,f.print,reset)
  if(f.grain&&reset)for(const [key,el] of Object.entries(grainInputs))setRange(el,grainDefaults[key])
  if(f.night){
    if(reset)delete f.customTint
    $('tint').value=f.customTint||f.tint
    setRange(vignette,46)
  }
  if(f.dots){setRange(dotSize,19);setRange(dotAngle,45)}
  inputs.forEach((el,k)=>setRange(el,f.values[k]))
  Array.from($('list').children).forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
  render()
}
function filter(canvas,limit,f,values,raw=false,source=photo,individual=false){
  const scale=Math.min(1,limit/Math.max(source.width,source.height))
  const w=canvas.width=Math.max(1,Math.round(source.width*scale))
  const h=canvas.height=Math.max(1,Math.round(source.height*scale))
  const ctx=canvas.getContext('2d')
  ctx.drawImage(source,0,0,w,h)
  if(individual&&(f.raw||f.print||f.grain)&&(values[0]!==25||values[1])){
    const frame=ctx.getImageData(0,0,w,h),d=frame.data
    const gain=2**((values[0]-25)/27),slope=1+values[1]*.023
    for(let i=0;i<d.length;i+=4)for(let j=i;j<i+3;j++)d[j]=(d[j]*gain-128)*slope+128
    ctx.putImageData(frame,0,0)
  }
  if(raw||f.raw||(!individual&&limit===Infinity&&$('backgroundMode').value!=='effect'))return
  if(f.print)return renderPrint(ctx,f.print,individual?individual.print:limit===240?printDefaults:printSettings(),Math.min(w,h))
  if(f.grain)return grainBlur(ctx,individual?individual.grain:limit===240?grainDefaults:currentGrain(),Math.min(w,h))
  const [ev,contrast,bloom,grain]=values
  if(f.lut) colorHeat(ctx,w,h,f,values,canvas!==base&&limit!==Infinity,source,individual)
  else {
  const frame=ctx.getImageData(0,0,w,h), d=frame.data
  const gain=2**((ev-25)/27), slope=1+contrast*.023
  const thumb=limit===240
  const tint=individual?individual.tint:thumb?f.tint:$('tint').value
  const rgb=f.night?[1,3,5].map(i=>parseInt(tint.slice(i,i+2),16)):null
  const edge=(individual?individual.vignette:thumb?46:+vignette.value)/100
  const pitch=Math.max(2,Math.min(w,h)*(individual?individual.dotSize:thumb?19:+dotSize.value)/1000)
  const theta=(individual?individual.dotAngle:thumb?45:+dotAngle.value)*Math.PI/180
  const cs=Math.cos(theta)*2*Math.PI/pitch,sn=Math.sin(theta)*2*Math.PI/pitch
  for(let i=0;i<d.length;i+=4){
    let l=(d[i]*.24+d[i+1]*.67+d[i+2]*.09)/255
    let t=Math.max(0,Math.min(1,(l*gain-.24)*slope+.24))
    const u=(i/4)%w,v=Math.floor(i/4/w)
    if(f.night){
      const falloff=1-edge*.62*((2*u/w-1)**2+(2*v/h-1)**2)
      t=Math.max(0,falloff)*(.035+.965*Math.sqrt(t))
      for(let c=0;c<3;c++)d[i+c]=rgb[c]*t
    }else if(f.dots){
      const screen=.5+.25*(Math.cos(cs*u+sn*v)+Math.cos(cs*v-sn*u))
      const tone=.038+.94*t
      d[i]=d[i+1]=d[i+2]=255*Math.min(1,Math.max(0,(tone-screen)*pitch*.65+.5))
    }else for(let c=0;c<3;c++)d[i+c]=f.low[c]+(f.high[c]-f.low[c])*t
  }
  ctx.putImageData(frame,0,0)
  }
  if(bloom){
    ctx.save()
    ctx.filter='blur('+Math.max(.6,Math.min(w,h)*bloom/8500)+'px)'
    ctx.globalAlpha=bloom/130
    ctx.drawImage(canvas,0,0)
    ctx.globalCompositeOperation='screen'
    ctx.globalAlpha=bloom/370
    ctx.drawImage(canvas,0,0)
    ctx.restore()
  }
  const result=ctx.getImageData(0,0,w,h),data=result.data
  let seed=531
  for(let i=0;i<data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const n=(seed/4294967296-.5)*grain*.68
    for(let k=0;k<3;k++)data[i+k]+=f.night?n*(.25+data[i+k]/120):n
  }
  ctx.putImageData(result,0,0)
}
function paint(){
  view.width=base.width;view.height=base.height
  view.classList.toggle('transparent',$('hideBG').checked||original===false&&photo?.hasAlpha)
  if(original||!$('hideBG').checked)view.getContext('2d').drawImage(base,0,0)
  syncVisibility()
  if(original){fillBoard(view);return}
  drawVisible(view)
  if(editing===true&&current&&isShown(current))drawHandles(view.getContext("2d"),current)
  if(isShown(piece))paperGuides()
  if(isShown(boxes[boxIndex]))regionGuides()
  if(!$('hideBG').checked)guides()
  if(isShown(primary()))drawLayout()
  if(photoIndex?isShown(board?.items[photoIndex]):!$('hideBG').checked)picGuide()
}
function render(){
  if(!photo)return
  $('compare').setAttribute('aria-pressed',original)
  $('compare').lastChild.textContent=original?'효과 보기':'원본 보기'
  if(effects[active].night)effects[active].customTint=$('tint').value
  filter(base,1400,effects[active],inputs.map(el=>+el.value),original)
  applyGraphics(base)
  paint()
}
let pending
function schedule(){
  original=false
  cancelAnimationFrame(pending)
  pending=requestAnimationFrame(render)
}
async function loadPhoto(file){
  if(file&&!/^image\/(jpeg|png|webp|avif)$/.test(file.type))return alert('JPG, PNG, WebP, AVIF 사진을 선택하세요.')
  try{
    const img=new Image()
    img.src=file?await readURL(file):sample
    await img.decode()
    for(const b of boxes)if(b.circle){
      const d=Math.min(b.w*view.width,b.h*view.height)/Math.min(view.width,view.height)*Math.min(img.width,img.height)
      b.w=d/img.width;b.h=d/img.height
      b.x=Math.min(1-b.w,b.x);b.y=Math.min(1-b.h,b.y)
    }
    img.hasAlpha=file?.type==='image/png';priorVisibility=null;board=null;photoIndex=0;photo=img;photoUI();setupHeat(effects[active],false)
    $('status').textContent=file?file.name.slice(0,20):'샘플 사진'
    projectPhotoUI()
    original=false;render()
    Array.from($('list').children).forEach((b,j)=>b.setAttribute('aria-pressed',j===active))
    projectLoaded(img)
    return img
  }catch(e){console.error(e);alert('사진을 열 수 없습니다. 다른 사진을 선택하세요.')}
}
$('openFile').onclick=()=>$('file').click()
$('file').onchange=e=>{if(e.target.files.length)loadPhoto(e.target.files[0]);e.target.value=''}
window.ondragover=e=>e.preventDefault()
window.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files.length)loadPhoto(e.dataTransfer.files[0])}
window.onpaste=e=>{if(e.clipboardData.files.length)loadPhoto(e.clipboardData.files[0])}
$('compare').onclick=()=>{original=!original;render()}
$('reset').onclick=()=>select(active,true)

let heatDragging=false
view.onpointerdown=e=>{
  if(!e.isPrimary)return
  if(editing==='photo'&&(photoIndex?!isShown(board.items[photoIndex]):$('hideBG').checked))return
  if(!editing&&effects[active].lut&&$('hideBG').checked)return
  heatDragging=!!effects[active].lut&&!editing&&!original
  view.setPointerCapture(e.pointerId);move(e,true)
}
view.onlostpointercapture=()=>{
  photoDrag=null;finishPaper()
  endLayoutDrag()
  finishRegion()
  if(heatDragging){heatDragging=false;schedule()}
}
view.onpointermove=e=>{if(view.hasPointerCapture(e.pointerId))move(e)}
function move(e,start=false){
  if(original)return
  const b=view.getBoundingClientRect(),clamp=v=>Math.max(0,Math.min(1,v))
  if(editing==="photo")return movePic(e,start,b)
  const u=clamp((e.clientX-b.left)/b.width),v=clamp((e.clientY-b.top)/b.height)
  if(effects[active].lut && !editing){
    heatMove(u,v,start)
  }else if(editing==='region')moveRegion(u,v,start,e.shiftKey)
  else if(editing==="paper")movePaper(u,v,start)
  else moveSticker(u,v,start,e.shiftKey)
}
function resultCanvas(paperOnly=false){return composeAsset(paperOnly?'paper':'full')}
$('save').onclick=()=>{
  if(!photo)return
  if(original){original=false;render()}
  try{
    const c=resultCanvas()
    const a=document.createElement('a')
    a.download=pieces.length?"Collage.png":(boxes.length||$('backgroundMode').value!=='effect'?'Color-Regions':effects[active].name)+'.png'
    c.toBlob(blob=>{
      if(!blob)return alert('더 작은 사진으로 다시 시도하세요.')
      a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    })
  }catch{alert('더 작은 사진으로 다시 시도하세요.')}
}
initStudio()
initPaper()
initPrint()
initGrain()
initRegions()
initHeat()
initStickers()
initLayout()
initGraphics()
initMasks();initPhotos();initLayerGraphics()
initProjects()
select(0)

const formaToken=location.hash.match(/^#forma=([a-f0-9-]{36})$/)?.[1]
let linkedPhoto=null,delivery=null
function finishForma(message){
 clearTimeout(delivery?.timeout);delivery=null
 $('formaNotice').textContent=message
 for(const b of $('formaDialog').querySelectorAll('[data-send]'))b.disabled=false
}
window.addEventListener('message',async e=>{
 if(e.origin!==location.origin||!e.data)return
 const {token,type,blob,name,message}=e.data
 if(formaToken&&token===formaToken&&e.source===opener&&type==='source'&&blob instanceof Blob){
  if(e.data.project){
    try{await openProject(e.data.project);linkedPhoto=board?.items[0].img||photo;queueSave();return}
    catch{notifyES('편집 설정 복구 실패 · PNG로 열었습니다.')}
  }
  const loaded=await loadPhoto(new File([blob],name||'Forma',{type:blob.type}))
  if(loaded)linkedPhoto=loaded
  return
 }
 if(!delivery||token!==delivery.token||e.source!==delivery.target){
  if(formaToken&&token===formaToken&&e.source===opener&&type==='error')alert('Forma 원본을 불러오지 못했어요.')
  return
 }
 if(type==='ready'){delivery.ready=true;sendWhenReady()}
 if(type==='done'){const tab=delivery.target;finishForma('Forma에 전달했어요. 연결된 탭을 확인하세요.');tab.focus()}
 if(type==='error')finishForma(message||'전송 실패 · 다시 시도하세요.')
})
function sendWhenReady(){
 if(!delivery?.ready||!delivery.blob||delivery.sent)return
 delivery.sent=true
 const {target,token,blob,mode}=delivery
 target.postMessage({type:'result',token,blob,mode:delivery.label?'paper':mode,label:delivery.label,project:delivery.project,batch:delivery.batch},location.origin)
}
function linkedForma(){return formaToken&&opener&&!opener.closed&&photo&&(board?.items[0].img||photo)===linkedPhoto}
$('toForma').onclick=()=>{
 if(!photo)return alert('사진을 먼저 열어 주세요.')
 if(location.protocol==='file:')return alert('GitHub Pages에서 이용해 주세요.')
 const linked=!!linkedForma()
 for(const b of $('formaDialog').querySelectorAll('[data-send]')){
   const key=b.dataset.send
   b.hidden=key==='new'||key==='batch'?false:['add','replace'].includes(key)?!linked:!selectedAssets().some(a=>a[0]===key)
 }
 $('formaNotice').textContent=delivery?'전송 중…':linked?'원본 크기로 전달해요. Forma의 자르기와 스타일은 유지됩니다.':'새 Forma 프로젝트로 열어요.'
 $('formaDialog').showModal()
}
for(const b of $('formaDialog').querySelectorAll('[data-send]'))b.onclick=async()=>{
 if(delivery)return
 const mode=b.dataset.send,standalone=mode==='new'||!linkedForma()
 if(standalone&&mode==='replace')return finishForma('원래 탭을 다시 확인하세요.')
 const token=standalone?crypto.randomUUID():formaToken
 const target=standalone?window.open('/forma/#effect='+token,'_blank'):opener
 if(!target)return finishForma('팝업을 허용하고 다시 시도하세요.')
 const task=delivery={target,token,mode,ready:!standalone,timeout:setTimeout(()=>finishForma('응답이 없어요. 탭을 확인하거나 새 도안으로 보내세요.'),45000)}
 for(const el of $('formaDialog').querySelectorAll('[data-send]'))el.disabled=true
 $('formaNotice').textContent='전송 중…'
 try{
  if(original){original=false;render()}
  await buildDelivery(task)
  if(delivery===task)sendWhenReady()
 }catch(err){if(delivery===task)finishForma(err.message||'이미지를 만들 수 없어요.')}
}
if(formaToken)autoKey='forma'
if(formaToken&&opener)opener.postMessage({type:'ready',token:formaToken},location.origin)
else startStudio()
