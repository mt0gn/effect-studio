let boxes=[],boxIndex=0,drawing=false,gesture=null
const boxHistory=[],boxSliders={}
const boxFields={borderColor:'lineColor',regionMode:'mode',regionBorder:'border',darkColor:'dark',lightColor:'light',regionText:'text'}
const unit=n=>Math.min(1,Math.max(0,n))
function newBox(x,y,w,h){
  return {x,y,w,h,...grainDefaults,...printDefaults,feather:0,weight:2,lineColor:'#ffffff',mode:'source',border:'none',dark:'#ee152e',light:'#00ffff',text:'',zoom:100,wave:0,mix:100}
}
function saveBoxes(){
  boxHistory.push([structuredClone(boxes),boxIndex,$('backgroundMode').value])
  if(boxHistory.length>40)boxHistory.shift()
  $('undoRegion').disabled=false
}
function repaintBoxes(){
  if(original)schedule()
  else if(photo)paint()
}
function boxUI(){
  const b=boxes[boxIndex]
  $('monoBackground').hidden=$('backgroundMode').value!=='mono'
  $('boxCount').textContent='부분 효과 '+boxes.length+'개'
  $('boxActions').hidden=$('clearRegion').hidden=!b
  $('drawRegion').textContent=drawing?'그리기 취소':'사각형 직접 그리기'
  $('regionList').replaceChildren(...boxes.map((v,i)=>new Option((v.pathList?'브러시 ':v.circle?'원형 ':'사각형 ')+(i+1)+' · '+$('regionMode').querySelector('[value='+v.mode+']').textContent,i)))
  $('regionList').selectedIndex=boxIndex
  $('regionOptions').hidden=$('deleteRegion').disabled=$('duplicateRegion').disabled=$('clearRegion').disabled=!b
  $('undoRegion').disabled=!boxHistory.length
  $('drawRegion').setAttribute('aria-pressed',drawing)
  $('regionHint').textContent=drawing?'사진에서 대각선으로 드래그해 사각형을 만드세요.':b?'박스를 끌어 이동하고 모서리를 끌어 크기를 바꾸세요. 더 필요하면 한 개씩 추가하세요.':'사진 전체에만 적용 중입니다. 영역을 추가하면 그 안의 색을 따로 바꿀 수 있어요.'
  $('colorCursor').hidden=true
  $('paintPanel').hidden=!b?.pathList
  for(const option of $('regionBorder').options)option.hidden=!!b?.pathList&&['corners','cross','label'].includes(option.value)
  $('borderPanel').hidden=!b||b.border==='none'
  printUI('localPrint',boxSliders,b?.mode)
  $('localGrain').hidden=b?.mode!=='grain'
  $('duplicateRegion').hidden=!!b?.pathList
  if(b&&!drawing){
    if(b.pathList)$('regionHint').textContent='사진 위에 칠하세요. 지우개로 이번 영역만 지울 수 있어요.'
    if(b.circle)$('regionHint').textContent='원을 끌어 옮기고 네 모서리의 흰 점으로 크기를 조절하세요.'
  }
  if(b){
    for(const [id,k] of Object.entries(boxFields))$(id).value=b[k]
    $('darkRow').hidden=b.mode!=='duotone'
    $('lightRow').hidden=!['tone','duotone'].includes(b.mode)
    $('regionText').hidden=b.border!=='label'
    for(const [key,el] of Object.entries(boxSliders))setRange(el,b[key])
  }
  repaintBoxes()
}
function initRegions(){
  $('regionTab').onclick=()=>{
    tab('region')
    $('monoBackground').hidden=$('backgroundMode').value!=='mono'
    Array.from($('monoBackground').querySelectorAll('input')).forEach((el,i)=>setRange(el,printInputs[printFields[i+5][0]].value))
  }
  for(const [key,label,max,min] of printFields.slice(-2)){
    const el=slider('monoBackground',label,max,min)
    setRange(el,printDefaults[key])
    el.oninput=()=>{setRange(el,el.value);setRange(printInputs[key],el.value);repaintBoxes()}
  }
  $('backgroundMode').onchange=boxUI
  initColorBrush()
  for(const id of ['addRegion','addCircle','addBrush'])$(id).onclick=()=>{
    saveBoxes()
    const i=boxes.length
    const [x,y]=[[.32,.32],[.08,.1],[.57,.55],[.55,.08],[.09,.56]][i%5]
    const b=newBox(x,y,.34,.32)
    if(id==='addCircle'){
      const d=Math.min(view.width,view.height)*.36
      b.circle=true;b.w=d/view.width;b.h=d/view.height
      b.x=x+.17-b.w/2;b.y=y+.16-b.h/2
    }
    if(id==='addBrush'){
      Object.assign(b,{x:0,y:0,w:1,h:1,pathList:[]})
      setEraser(false)
    }
    if($('backgroundMode').value==='source'||($('backgroundMode').value==='effect'&&effects[active].raw))b.mode='invert'
    boxIndex=boxes.push(b)-1
    drawing=false;boxUI()
  }
  $('drawRegion').onclick=()=>{drawing=!drawing;boxUI()}
  $('regionList').onchange=()=>{drawing=false;boxIndex=+$('regionList').value;boxUI()}
  $('duplicateRegion').onclick=()=>{
    saveBoxes()
    const b=boxes[boxIndex]
    boxIndex=boxes.push({...b,x:Math.min(1-b.w,b.x+.04),y:Math.min(1-b.h,b.y+.04)})-1
    drawing=false;boxUI()
  }
  $('deleteRegion').onclick=()=>{saveBoxes();boxes.splice(boxIndex,1);boxIndex=Math.max(0,boxIndex-1);boxUI()}
  $('clearRegion').onclick=()=>{saveBoxes();boxes=[];boxIndex=0;drawing=false;boxUI()}
  $('undoRegion').onclick=()=>{
    const [old,i,bg]=boxHistory.pop()
    boxes=old;boxIndex=i;$('backgroundMode').value=bg;drawing=false;boxUI()
  }
  $('focusPoster').onclick=()=>{
    saveBoxes()
    $('backgroundMode').value='mono'
    boxes=[newBox(.29,.08,.265,.61),newBox(.66,.56,.24,.135)].map(b=>({...b,mode:'press',border:'line',weight:2}))
    boxIndex=0;drawing=false;boxUI()
  }
  for(const id of ['cyan','duo'])$(id).onclick=()=>{
    saveBoxes()
    const cyan=id==='cyan'
    $('backgroundMode').value=cyan?'negative':'gray'
    boxes=(cyan?[newBox(.49,.13,.32,.27),newBox(.24,.56,.29,.27)]:[newBox(.27,.17,.36,.33),newBox(.54,.52,.36,.25)]).map((b,i)=>({
      ...b,mode:cyan?'duotone':'tone',border:cyan?'label':'cross',text:'SCAN / 0'+(i+1),
      light:cyan?'#00ffff':i?'#149ce5':'#ff521d',wave:cyan?32:12,zoom:cyan?135:100
    }))
    boxIndex=0;drawing=false;boxUI();$('boxCount').scrollIntoView({block:'nearest',container:'nearest'})
  }
  for(const [id,k] of Object.entries(boxFields))$(id).oninput=()=>{
    saveBoxes();boxes[boxIndex][k]=$(id).value
    if(id==='regionMode'||id==='regionBorder')boxUI()
    else repaintBoxes()
  }
  for(const [key,label,max,min] of [...printFields,...grainFields,['weight','테두리 두께',18,1],['feather','경계 부드러움',100,0],['zoom','확대 (%)',400,100],['wave','물결 왜곡',100,0],['mix','불투명도',100,0]]){
    const el=boxSliders[key]=slider(key in printDefaults?'localPrint':key in grainDefaults?'localGrain':key==='weight'?'borderPanel':key==='feather'?'edgePanel':'regionOptions',label,max,min)
    el.onpointerdown=saveBoxes;el.onkeydown=saveBoxes
    el.oninput=()=>{boxes[boxIndex][key]=+el.value;setRange(el,el.value);repaintBoxes()}
  }
  boxUI()
}
function moveRegion(x,y,start,shift){
  const target=boxes[boxIndex]
  if(target?.pathList&&!drawing){
    if(!isShown(target))return
    if(start){
      saveBoxes()
      gesture={stroke:{erase:erasing,size:+colorSize.value,soft:+colorSoft.value,pts:[]}}
      target.pathList.push(gesture.stroke)
    }
    if(!gesture?.stroke)return
    gesture.stroke.pts.push([x,y])
    showColorCursor(x,y)
    queueBrushPaint()
    return
  }
  if(start){
    const b=boxes[boxIndex]
    const dx=13/view.clientWidth,dy=13/view.clientHeight
    if(drawing){
      saveBoxes()
      boxIndex=boxes.push(newBox(x,y,0,0))-1
      gesture={x,y,create:true}
    }else if(!shift&&b&&isShown(b)&&Math.abs(Math.abs(x-b.x-b.w/2)-b.w/2)<dx&&Math.abs(Math.abs(y-b.y-b.h/2)-b.h/2)<dy){
      saveBoxes()
      gesture={x:x<b.x+b.w/2?b.x+b.w:b.x,y:y<b.y+b.h/2?b.y+b.h:b.y}
    }else{
      const i=boxes.findLastIndex(r=>isShown(r)&&!r.pathList&&(r.circle?Math.hypot((x-r.x)/r.w-.5,(y-r.y)/r.h-.5)<=.5:x>=r.x&&y>=r.y&&x<=r.x+r.w&&y<=r.y+r.h))
      if(i<0)return
      if(shift){toggleItem(boxes[i]);return}
      saveBoxes()
      if(!extraItems.has(boxes[i]))boxIndex=i
      gesture={move:true}
      boxUI()
      beginLayoutDrag(x,y)
    }
    return
  }
  if(!gesture)return
  const b=boxes[boxIndex],g=gesture
  if(g.move){
    shiftLayout(x,y)
  }else{
    if(b.circle){
      const d=Math.min(view.width,view.height,Math.max(8,Math.abs(x-g.x)*view.width,Math.abs(y-g.y)*view.height))
      b.w=d/view.width;b.h=d/view.height
    }else{
      b.w=Math.max(.015,Math.abs(x-g.x));b.h=Math.max(.015,Math.abs(y-g.y))
    }
    b.x=Math.min(1-b.w,x<g.x?Math.max(0,g.x-b.w):g.x)
    b.y=Math.min(1-b.h,y<g.y?Math.max(0,g.y-b.h):g.y)
  }
  paint()
}
function finishRegion(){
  if(!gesture)return
  if(gesture.stroke){gesture=null;paint();return}
  if(gesture.create&&!boxes[boxIndex].w)boxes[boxIndex]=newBox(Math.min(.7,unit(gesture.x-.15)),Math.min(.7,unit(gesture.y-.15)),.3,.3)
  drawing=false;gesture=null;boxUI()
}
function regionGuides(){
  if(original||editing!=='region'||drawing||!boxes.length||boxes[boxIndex].pathList)return
  const g=view.getContext('2d'),b=boxes[boxIndex],w=view.width,h=view.height,k=w/view.clientWidth
  g.save();g.strokeStyle='#53ffb7';g.lineWidth=k;g.setLineDash([5*k,4*k])
  if(b.circle){g.beginPath();g.ellipse((b.x+b.w/2)*w,(b.y+b.h/2)*h,b.w*w/2,b.h*h/2,0,0,Math.PI*2);g.stroke()}
  else g.strokeRect(b.x*w,b.y*h,b.w*w,b.h*h)
  g.setLineDash([]);g.fillStyle='white';g.strokeStyle='#121212'
  for(const x of [b.x,b.x+b.w])for(const y of [b.y,b.y+b.h]){
    g.fillRect(x*w-4*k,y*h-4*k,8*k,8*k);g.strokeRect(x*w-4*k,y*h-4*k,8*k,8*k)
  }
  g.restore()
}
function mapColors(ctx,mode,b){
  if(['grain','press','mono'].includes(mode))mode='source'
  if(mode==='source'&&!b?.wave)return
  const {width:w,height:h}=ctx.canvas
  const frame=ctx.getImageData(0,0,w,h),d=frame.data
  const wave=(b?.wave||0)*.001
  const src=wave?d.slice():d
  const rgb=hex=>[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16))
  const lo=b&&rgb(b.dark),hi=b&&rgb(b.light)
  for(let y=0,i=0;y<h;y++){
    const offset=Math.round(w*wave*Math.sin(15*y/h))
    for(let x=0;x<w;x++,i+=4){
      let j=i
      if(wave){
        const row=Math.min(h-1,Math.max(0,y+Math.round(h*wave*Math.sin(12*x/w+4*y/h))))
        j=4*(row*w+Math.min(w-1,Math.max(0,x+offset)))
        d[i+3]=src[j+3]
      }
      const l=(src[j]*.24+src[j+1]*.67+src[j+2]*.09)/255
      for(let c=0;c<3;c++){
        if(mode==='invert')d[i+c]=255-src[j+c]
        else if(mode==='source')d[i+c]=src[j+c]
        else if(mode==='tone')d[i+c]=l<.55?12+(hi[c]-12)*l/.55:hi[c]+(255-hi[c])*(l-.55)/.45
        else if(mode==='duotone')d[i+c]=lo[c]+(hi[c]-lo[c])*unit((l-.16)*1.65)
        else d[i+c]=255*(mode==='gray'?l:1-l)
      }
    }
  }
  ctx.putImageData(frame,0,0)
}
function drawRegions(canvas,subset=boxes,skipBG=false){
  if(original)return
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height,s=Math.min(w,h)
  const bg=$('backgroundMode').value
  if(!skipBG&&bg!=='effect'){
    g.clearRect(0,0,w,h);g.drawImage(photo,0,0,w,h);mapColors(g,bg)
    if(bg==='mono')renderPrint(g,bg,printSettings(),s)
  }
  for(const b of subset){
    if(!b.w||!b.h)continue
    const x=Math.round(b.x*w),y=Math.round(b.y*h)
    const W=Math.max(1,Math.round(b.w*w)),H=Math.max(1,Math.round(b.h*h))
    if(b.pathList){drawBrushArea(g,b,W,H,canvas===view);continue}
    const patch=makeLayer(W,H),p=patch.getContext('2d')
    const z=b.zoom/100
    if(z===1)p.drawImage(photo,-x,-y,w,h)
    else p.drawImage(photo,(b.x+b.w*(1-1/z)/2)*photo.width,(b.y+b.h*(1-1/z)/2)*photo.height,b.w*photo.width/z,b.h*photo.height/z,0,0,W,H)
    mapColors(p,b.mode,b)
    if(['press','mono'].includes(b.mode))renderPrint(p,b.mode,b,s,x,y)
    if(b.mode==='grain')grainBlur(p,b,s)
    if(b.feather)featherPatch(p,b)
    g.save();g.globalAlpha=b.mix/100
    if(b.circle){
      g.beginPath();g.ellipse(x+W/2,y+H/2,W/2,H/2,0,0,Math.PI*2)
      g.save();g.clip();g.drawImage(patch,x,y);g.restore()
    }else g.drawImage(patch,x,y)
    g.strokeStyle=b.lineColor;g.lineWidth=s*b.weight/1000
    if(b.border==='corners'){
      const len=Math.min(s*.045,W*.25,H*.25),gap=s*.008
      g.beginPath()
      for(const u of [-1,1])for(const v of [-1,1]){
        const X=x+W/2+u*(W/2+gap),Y=y+H/2+v*(H/2+gap)
        g.moveTo(X-u*len,Y);g.lineTo(X,Y);g.lineTo(X,Y-v*len)
      }
      g.stroke()
    }else if(b.border!=='none'){if(b.circle)g.stroke();else g.strokeRect(x,y,W,H)}
    if(b.border==='cross'){
      const r=s*.015
      g.beginPath()
      for(const u of [x,x+W])for(const v of [y,y+H]){
        g.moveTo(u-r,v);g.lineTo(u+r,v);g.moveTo(u,v-r);g.lineTo(u,v+r)
      }
      g.stroke()
    }
    if(b.border==='label'){
      const f=Math.min(s*.023,W*.13),t=y+H+f*1.8<=h?y+H:y+H-f*1.8
      g.fillStyle='#282828';g.fillRect(x,t,W,f*1.8);g.strokeRect(x,t,W,f*1.8)
      g.fillStyle='white';g.font='bold '+f+'px monospace';g.textBaseline='middle'
      g.fillText(b.text,x+f*.35,t+f*.9,W-f*.7)
    }
    g.restore()
  }
}

let colorSize,colorSoft,erasing=false,brushFrame
const colorCache=new WeakMap()
function queueBrushPaint(){
  cancelAnimationFrame(brushFrame)
  brushFrame=requestAnimationFrame(paint)
}
function setEraser(value){
  erasing=value
  $('paintColor').setAttribute('aria-pressed',!value)
  $('eraseColor').setAttribute('aria-pressed',value)
  $('colorCursor').classList.toggle('erase',value)
}
function showColorCursor(x,y){
  const el=$('colorCursor')
  el.hidden=!isShown(boxes[boxIndex])||original||editing!=='region'||drawing||!boxes[boxIndex]?.pathList
  if(el.hidden)return
  const b=view.getBoundingClientRect(),s=$('stage').getBoundingClientRect()
  el.style.left=b.left-s.left+x*b.width+'px'
  el.style.top=b.top-s.top+y*b.height+'px'
  el.style.width=el.style.height=Math.min(b.width,b.height)*colorSize.value/100+'px'
}
function initColorBrush(){
  colorSize=slider('paintPanel','브러시 크기',70,1)
  colorSoft=slider('paintPanel','가장자리 부드러움')
  setRange(colorSize,14);setRange(colorSoft,18)
  for(const el of [colorSize,colorSoft]){
    el.oninput=()=>{setRange(el,el.value);showColorCursor(.5,.5)}
    el.onchange=()=>{$('colorCursor').hidden=true}
  }
  $('paintColor').onclick=()=>setEraser(false)
  $('eraseColor').onclick=()=>setEraser(true)
  view.addEventListener('pointermove',e=>{
    const r=view.getBoundingClientRect()
    showColorCursor((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
  })
  for(const ev of ['pointerleave','pointerup','pointercancel'])view.addEventListener(ev,e=>{
    if(ev!=='pointerup'||e.pointerType!=='mouse')$('colorCursor').hidden=true
  })
}
function applyColorStroke(ctx,stroke){
  const {width:w,height:h}=ctx.canvas
  const diameter=Math.min(w,h)*stroke.size/100,soft=stroke.soft/100
  ctx.save()
  ctx.lineJoin=ctx.lineCap='round'
  ctx.lineWidth=diameter*(1-.45*soft)
  if(soft)ctx.filter='blur('+diameter*soft*.14+'px)'
  if(stroke.erase)ctx.globalCompositeOperation='destination-out'
  ctx.beginPath()
  for(const [x,y] of stroke.pts)ctx.lineTo(x*w,y*h)
  const [x,y]=stroke.pts.at(-1)
  ctx.lineTo(x*w+.01,y*h);ctx.stroke()
  ctx.restore()
}
function drawBrushArea(g,b,w,h,preview){
  if(!b.pathList.length)return
  let cache=preview&&colorCache.get(b)
  if(!cache||cache.photo!==photo||cache.mask.width!==w||cache.mask.height!==h){
    cache={photo,mask:makeLayer(w,h),done:0}
    if(preview)colorCache.set(b,cache)
  }
  const key=[b.mode,b.dark,b.light,b.zoom,b.wave,...Object.keys({...grainDefaults,...printDefaults}).map(k=>b[k])].join()
  if(cache.key!==key){
    const source=makeLayer(w,h),p=source.getContext('2d')
    const z=b.zoom/100
    p.drawImage(photo,(1-z)*w/2,(1-z)*h/2,w*z,h*z)
    mapColors(p,b.mode,b)
    if(['press','mono'].includes(b.mode))renderPrint(p,b.mode,b,Math.min(w,h))
    if(b.mode==='grain')grainBlur(p,b,Math.min(w,h))
    cache.key=key;cache.source=source
  }
  const mask=cache.mask.getContext('2d')
  const activeStroke=gesture?.stroke
  while(cache.done<b.pathList.length&&b.pathList[cache.done]!==activeStroke){
    applyColorStroke(mask,b.pathList[cache.done++])
  }
  const result=makeLayer(w,h),p=result.getContext('2d')
  p.drawImage(cache.mask,0,0)
  if(cache.done<b.pathList.length)applyColorStroke(p,activeStroke)
  g.save();g.globalAlpha=b.mix/100
  if(b.border!=='none')brushOutline(g,result,b)
  if(b.feather)blurCopy(p,Math.min(w,h)*b.feather*.00038)
  p.globalCompositeOperation='source-in'
  p.drawImage(cache.source,0,0)
  g.drawImage(result,0,0);g.restore()
}

