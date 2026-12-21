const layers=[],undoStack=[],ranges={}
let current,serial=0,drag
const frames=[
 ['tag','라벨 박스','M3 8H33V27H3Z M3 8V3H16V8'],
 ['poster','전체 프레임','M1 6H35V29H1Z M1 6V1H22V6 M5 10H31V25H5Z'],
 ['box','사각형','M3 4H33V26H3Z'],
 ['scan','IR 카메라','M2 9V2H9 M27 2H34V9 M2 21V28H9 M27 28H34V21 M12 5H24V25H12Z'],
 ['grid','눈금 프레임','M6 3H30V25H6Z M10 25V29 M18 25V29 M26 25V29'],
 ['line','점선','M1 24L6 21M9 19L14 16M17 14L22 11M25 9L30 6']
]
function snapshot(){
  undoStack.push([structuredClone(layers),current?.id])
  if(undoStack.length>60)undoStack.shift()
  $('back').disabled=false
}
function refresh(){
  if(original){original=false;render()}
  else if(photo)paint()
}
function layerName(l){return l.id+' · '+l.name+(l.text?' / '+l.text:'')}
function syncLayers(){
  $('count').textContent='레이어 '+layers.length
  $('layers').replaceChildren()
  for(const l of [...layers].reverse()){
    const b=document.createElement('button'),i=document.createElement('i'),span=document.createElement('span')
    span.textContent=layerName(l);i.style.background=l.ink
    b.append(i,span);b.setAttribute('aria-pressed',l===current)
    b.onclick=e=>e.shiftKey?toggleItem(l):selectLayer(l)
    $('layers').append(b)
  }
  $('back').disabled=!undoStack.length
  $('clear').disabled=!layers.length
}
function selectLayer(l){
  current=l;syncLayers()
  $('options').hidden=!l
  if(l){
    $('up').disabled=l===layers.at(-1)
    $('down').disabled=l===layers[0]
    $('labels').hidden=!l.label
    $('lineStyle').hidden=!!l.shape
    $('caption').value=l.text
    for(const k of ['ink','align','dash'])$(k).value=l[k]
    for(const [k,el] of Object.entries(ranges)){
      el.parentNode.hidden=(k==='height'&&(l.shape||l.type==='line'))||(k==='font'&&!l.label)
      setRange(el,k==='x'||k==='y'?Math.round(l[k]*100):l[k])
    }
    $('layers').querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',container:'nearest'})
  }
  refresh()
}
function addLayer(type,name,shape=0){
  snapshot()
  const poster=type==='poster',scan=type==='scan',line=type==='line',tag=type==='tag'
  const offset=poster||scan?0:[0,-.12,.12,-.06,.06][layers.length%5]
  const l={type,name,shape,id:++serial,x:.5+offset,y:poster ? .515 : .5+offset,
    width:poster?96:scan?94:shape?38:32,height:poster?92:scan?92:48,
    angle:line?-30:0,weight:shape?4:2,opacity:100,glow:shape?5:0,
    label:tag||poster,text:tag?'Look_'+String(serial).padStart(2,'0'):poster?'FRAME 01':'',
    font:20,align:'left',dash:line?'dot':'',ink:tag?'#d57670':shape?'#21ff9c':'#42ff24'}
  layers.push(l);selectLayer(l)
}
function initStickers(){
  for(const [type,name,path] of frames){
    const b=document.createElement('button')
    b.innerHTML='<svg viewBox="0 0 36 30"><path d="'+path+'"/></svg>'+name
    b.onclick=()=>addLayer(type,name)
    $('frames').append(b)
  }
  shapes.forEach(([name,path],i)=>{
    if(!i)return
    const b=document.createElement('button')
    b.innerHTML='<svg viewBox="-110 -110 220 220"><path stroke-width="8" d="'+path+'"/></svg>'+name
    b.onclick=()=>addLayer('cross',name,i)
    $('shapes').append(b)
  })
  for(const [key,name,max,min] of [['width','너비',150,1],['height','높이',150,1],['angle','각도',180,-180],['x','가로 위치 (%)',100,0],['y','세로 위치 (%)',100,0],['font','글자 크기',80,6],['weight','선 굵기',15,1],['opacity','불투명도',100,0],['glow','광선',25,0]]){
    const el=ranges[key]=slider('options',name,max,min)
    el.onpointerdown=snapshot
    el.onkeydown=snapshot
    el.oninput=()=>{if(key==='angle'&&$('angleSnap').checked)el.value=Math.round(el.value/15)*15;current[key]=+el.value/(key==='x'||key==='y'?100:1);setRange(el,el.value);refresh()}
  }
  for(const key of ['ink','caption','align','dash']){
    $(key).oninput=()=>{snapshot();current[key==='caption'?'text':key]=$(key).value;syncLayers();refresh()}
  }
  $('copy').onclick=()=>{
    snapshot()
    const l={...current,id:++serial,x:current.x>.9?current.x-.05:current.x+.05,y:current.y>.9?current.y-.05:current.y+.05}
    layers.push(l);selectLayer(l)
  }
  $('remove').onclick=()=>{snapshot();layers.splice(layers.indexOf(current),1);selectLayer(layers.at(-1))}
  $('clear').onclick=()=>{snapshot();layers.length=0;selectLayer()}
  $('back').onclick=()=>{
    const [old,id]=undoStack.pop()
    layers.splice(0,layers.length,...old)
    selectLayer(layers.find(l=>l.id===id))
  }
  for(const [key,dir] of [['up',1],['down',-1]])$(key).onclick=()=>{
    snapshot()
    const i=layers.indexOf(current)
    layers.splice(i,1);layers.splice(i+dir,0,current);selectLayer(current)
  }
  addLayer('cross',shapes[1][0],1)
  undoStack.length=0;syncLayers()
}
function bounds(l,w,h){
  const s=Math.min(w,h),a=l.width*(l.shape?s:w)/200
  return {s,a,b:l.shape?a:l.type==='line'?0:h*l.height/200,r:l.angle*Math.PI/180}
}
function overlay(canvas){
  if(original)return
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height
  for(const l of layers){
    const {s,a,b,r}=bounds(l,w,h)
    g.save()
    g.translate(w*l.x,h*l.y);g.rotate(r)
    g.strokeStyle=g.fillStyle=g.shadowColor=l.ink
    g.lineWidth=s*l.weight/1000;g.shadowBlur=s*l.glow/1000;g.globalAlpha=l.opacity/100
    if(l.dash)g.setLineDash([g.lineWidth*1.4,g.lineWidth*2])
    if(l.shape){
      g.save();g.scale(a/100,a/100);g.lineWidth*=100/a
      g.stroke(new Path2D(shapes[l.shape][1]));g.restore()
    }else if(l.type==='line'){
      g.beginPath();g.moveTo(-a,0);g.lineTo(a,0);g.stroke()
    }else if(l.type==='scan'){
      for(const u of [-1,1])for(const v of [-1,1]){
        g.beginPath();g.moveTo(u*a*.65,v*b);g.lineTo(u*a,v*b);g.lineTo(u*a,v*b*.65);g.stroke()
      }
      g.strokeRect(-a*.34,-b*.55,a*.68,b*1.1)
      g.font='bold '+s*.023+'px monospace'
      g.fillText('IR-CAM ACTIVE',-a*.92,-b*.89,a*1.7)
      g.textAlign='right';g.fillText('SCANNING...',a*.92,b*.92,a*1.7)
    }else{
      g.strokeRect(-a,-b,2*a,2*b)
      if(l.type==='grid'){
        g.font='bold '+s*.021+'px monospace'
        g.fillText('SPECTRAL / 01',-a,-b-s*.02,2*a)
        for(let i=-4;i<=4;i++)g.fillRect(i*a/5,b,s*.002,s*(i%2?.009:.018))
      }
      if(l.label&&l.text){
        const f=s*l.font/1000
        g.font='bold '+f+'px Arial, sans-serif'
        const width=g.measureText(l.text).width+f*.6,left=l.align==='right'?a-width:-a
        g.fillRect(left,-b-f*1.4,width,f*1.4)
        const [red,green,blue]=[1,3,5].map(i=>parseInt(l.ink.slice(i,i+2),16))
        g.fillStyle=red*.3+green*.59+blue*.11>145?'#080909':'#fff'
        g.shadowBlur=0;g.textBaseline='middle';g.fillText(l.text,left+f*.3,-b-f*.67)
      }
    }
    g.restore()
    if(canvas===view&&editing===true&&current===l){
      g.save();g.translate(w*l.x,h*l.y);g.rotate(r)
      const d=s*.011
      g.strokeStyle='#111';g.fillStyle='white';g.lineWidth=d*.15
      for(const u of [-a,a])for(const v of b?[-b,b]:[0]){
        g.fillRect(u-d/2,v-d/2,d,d);g.strokeRect(u-d/2,v-d/2,d,d)
      }
      g.restore()
    }
  }
}
function moveSticker(u,v,start,shift){
  if(start){
    const w=view.width,h=view.height,pad=10*w/view.clientWidth
    const hits=[]
    for(const l of [...layers].reverse()){
      const {a,b,r,s}=bounds(l,w,h)
      const dx=(u-l.x)*w,dy=(v-l.y)*h
      const X=dx*Math.cos(r)+dy*Math.sin(r),Y=dy*Math.cos(r)-dx*Math.sin(r)
      const ex=Math.abs(X)-a,ey=Math.abs(Y)-b
      const label=l.label&&l.text&&Y< -b&&Y> -b-s*l.font*.0014&&Math.abs(X)<a
      if(label||(ex<=pad&&ey<=pad))hits.push({l,edge:label||ex>=-pad||ey>=-pad||l.shape})
    }
    const hit=hits.find(t=>t.edge)||hits.find(t=>t.l===current)||hits[0]
    drag=null
    if(!hit)return
    if(shift&&editing===true){toggleItem(hit.l);return}
    if(current!==hit.l&&!extraItems.has(hit.l))selectLayer(hit.l)
    beginLayoutDrag(u,v)
    drag={dx:current.x-u,dy:current.y-v,saved:false}
  }else if(drag&&current){
    if(!drag.saved){snapshot();drag.saved=true}
    shiftLayout(u,v)
    paint()
  }
}
