const extraItems=new Set()
let primaryItem,layoutDrag,guideLines=[],layoutKey=''
const isPart=()=>editing==='region'
const primary=()=>isPart()?boxes[boxIndex]:current
const candidates=()=>isPart()?boxes.filter(b=>!b.pathList):layers
const selection=()=>[primary(),...extraItems].filter(l=>l&&isShown(l)&&!l.pathList)
const rememberLayout=()=>isPart()?saveBoxes():snapshot()
function initLayout(){
  const panel=document.createElement('details')
  panel.id='layout'
  panel.innerHTML=`<summary>정렬 · 대칭 복제</summary>
  <div class=switches><label><input id=showGuides type=checkbox checked>보조선</label>
  <label><input id=magnet type=checkbox checked>자동 맞춤</label>
  <label><input id=angleSnap type=checkbox>15° 회전</label></div>
  <div class=layoutGrid><button data-op=center>사진 중앙</button><button data-op=cx>가로 중앙</button><button data-op=cy>세로 중앙</button></div>
  <p>사진 중심축 기준으로 대칭 복제</p>
  <div class=layoutGrid><button data-op=mx>좌우 대칭</button><button data-op=my>상하 대칭</button><button data-op=both>4방향</button></div>
  <p id=layoutNote role=status></p>
  <div class=row><b id=multiCount></b><button id=allItems>전체 선택</button><button id=oneItem>선택 해제</button></div>
  <div class="choices layoutGrid" id=choices></div>
  <p>위 목록을 누르거나 Shift + 클릭으로 추가 선택하세요. 방향키는 1px, Shift와 함께 누르면 10px 이동합니다.</p>
  <div class=layoutGrid id=multiOps></div>`
  $('stickLayout').append(panel)
  for(const [op,label] of Object.entries({left:'왼쪽',midX:'가로 중심',right:'오른쪽',top:'위쪽',midY:'세로 중심',bottom:'아래쪽',spaceX:'가로 간격',spaceY:'세로 간격',size:'크기 통일'})){
    const b=document.createElement('button')
    b.dataset.op=op;b.textContent=label;$('multiOps').append(b)
  }
  for(const b of panel.querySelectorAll('[data-op]'))b.onclick=()=>layoutAction(b.dataset.op)
  $('allItems').onclick=()=>{for(const l of candidates())if(l!==primary())extraItems.add(l);paint()}
  $('oneItem').onclick=()=>{extraItems.clear();paint()}
  $('showGuides').onchange=paint
  $('angleSnap').onchange=()=>{
    const enabled=$('angleSnap').checked
    if(enabled&&current&&current.angle%15){
      snapshot()
      current.angle=Math.round(current.angle/15)*15
      setRange(ranges.angle,current.angle)
      paint()
    }
  }
  ranges.angle.addEventListener('keydown',e=>{
    if(!$('angleSnap').checked||!e.key.startsWith('Arrow'))return
    e.preventDefault()
    const dir=['ArrowLeft','ArrowDown'].includes(e.key)?-1:1
    current.angle=Math.max(-180,Math.min(180,(Math.round(current.angle/15)+dir)*15))
    setRange(ranges.angle,current.angle)
    refresh()
  })
  window.addEventListener('keydown',e=>{
    if((editing==='paper'||editing==='photo')||!editing||original||!primary()||primary().pathList||e.target.matches('input,textarea,select,[contenteditable]')||e.altKey||e.ctrlKey||e.metaKey)return
    const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
    if(!dir)return
    e.preventDefault()
    if(!e.repeat)rememberLayout()
    const step=e.shiftKey?10:1
    translateItems(selection(),dir[0]*step/photo.width,dir[1]*step/photo.height)
    updatePositions();paint()
  })
  panel.hidden=true
}
function switchLayout(){
  extraItems.clear();layoutKey='';primaryItem=null;layoutDrag=null;guideLines=[]
  $(isPart()?'partLayout':'stickLayout').append($('layout'))
  $('angleSnap').parentNode.hidden=isPart()
}
function toggleItem(l){
  if(!l||l.pathList)return
  if(l===primary()){extraItems.clear()}
  else if(extraItems.has(l))extraItems.delete(l)
  else extraItems.add(l)
  paint()
}
function layoutUI(){
  const main=primary()
  if(primaryItem!==main){extraItems.clear();primaryItem=main;layoutKey=''}
  $('layout').hidden=!editing||!main||!!main.pathList
  if($('layout').hidden)return
  const list=candidates(),chosen=selection()
  for(const l of extraItems)if(!list.includes(l))extraItems.delete(l)
  const key=list.map((l,i)=>[l.id||i,l===main,extraItems.has(l),l.type]).join('|')
  if(layoutKey===key)return
  layoutKey=key
  $('layoutNote').textContent=''
  $('multiCount').textContent=chosen.length+'개 선택'
  $('choices').replaceChildren()
  for(const l of list){
    const b=document.createElement('button')
    b.textContent=isPart()?(l.circle?'원형 ':'사각형 ')+(boxes.indexOf(l)+1):l.id+' '+l.name
    b.setAttribute('aria-pressed',chosen.includes(l))
    b.onclick=()=>toggleItem(l)
    $('choices').append(b)
  }
  for(const b of $('multiOps').children)b.disabled=chosen.length<(b.dataset.op.startsWith('space')?3:2)
}
function geometry(l){
  if(!l.id)return {x:l.x+l.w/2,y:l.y+l.h/2,w:l.w,h:l.h}
  const w=photo.width,h=photo.height,{a,b,r}=bounds(l,w,h)
  const height=l.shape===1?b*.55:l.shape===3?0:l.shape===8?b*.78:b
  const c=Math.abs(Math.cos(r)),s=Math.abs(Math.sin(r))
  return {x:l.x,y:l.y,w:2*(a*c+height*s)/w,h:2*(height*c+a*s)/h}
}
function extent(items,k){
  const dim=k==='x'?'w':'h'
  const min=Math.min(...items.map(g=>g[k]-g[dim]/2)),max=Math.max(...items.map(g=>g[k]+g[dim]/2))
  return [min,(min+max)/2,max]
}
function translateItems(items,dx,dy){
  for(const k of ['x','y']){
    const low=Math.max(...items.map(l=>-l[k]))
    const high=Math.min(...items.map(l=>1-l[k]-(l.id?0:k==='x'?l.w:l.h)))
    const delta=Math.max(low,Math.min(high,k==='x'?dx:dy))
    for(const l of items)l[k]+=delta
  }
}
function updatePositions(){
  if(!isPart()&&current){
    for(const k of ['x','y'])setRange(ranges[k],Math.round(current[k]*100))
  }
}
function layoutAction(op){
  const items=selection(),main=primary(),note=$('layoutNote')
  if(!items.length)return
  note.textContent=''
  if(['mx','my','both'].includes(op)){
    const copies=[]
    for(const l of items){
      const geo=geometry(l)
      for(const axis of op==='both'?['mx','my','both']:[op]){
        const flipX=axis!=='my'&&Math.abs(geo.x-.5)>1e-7
        const flipY=axis!=='mx'&&Math.abs(geo.y-.5)>1e-7
        if(!flipX&&!flipY||axis==='both'&&!(flipX&&flipY))continue
        const c={...l}
        if(flipX)c.x=1-l.x-(l.id?0:l.w)
        if(flipY)c.y=1-l.y-(l.id?0:l.h)
        if(l.id){
          c.id=++serial
          if(flipX!==flipY)c.angle=-l.angle
          if(flipX&&l.align!=='center')c.align=l.align==='left'?'right':'left'
          if(flipY)c.labelSide=l.labelSide==='top'?'bottom':'top'
          if(l.corner!=='all')c.corner=(flipY?(l.corner[0]==='t'?'b':'t'):l.corner[0])+(flipX?(l.corner[1]==='l'?'r':'l'):l.corner[1])
        }
        copies.push(c)
      }
    }
    if(!copies.length){note.textContent='중심축에 있어 복제 위치가 겹칩니다. 먼저 옆으로 옮겨 주세요.';return}
    rememberLayout()
    if(isPart()){boxes.push(...copies);boxIndex=boxes.length-1;boxUI()}
    else{layers.push(...copies);selectLayer(layers.at(-1))}
    return
  }
  rememberLayout()
  if(['center','cx','cy'].includes(op)){
    const all=items.map(geometry)
    translateItems(items,op==='cy'?0:.5-extent(all,'x')[1],op==='cx'?0:.5-extent(all,'y')[1])
  }else if(op==='size'){
    const ref=geometry(main)
    for(const l of items){
      if(l===main)continue
      const old=geometry(l)
      if(l.id){
        const w=photo.width,h=photo.height,s=Math.min(w,h)
        const {a,b}=bounds(main,w,h)
        l.width=Math.min(150,Math.max(1,a*200/(l.shape?s:w)))
        if(!l.shape&&b)l.height=Math.min(150,Math.max(1,b*200/h))
      }else{
        l.w=ref.w;l.h=ref.h
        if(l.circle){const d=Math.min(l.w*photo.width,l.h*photo.height);l.w=d/photo.width;l.h=d/photo.height}
        l.x=Math.max(0,Math.min(1-l.w,old.x-l.w/2));l.y=Math.max(0,Math.min(1-l.h,old.y-l.h/2))
      }
    }
  }else{
    const k=['left','right','midX','spaceX'].includes(op)?'x':'y',d=k==='x'?'w':'h'
    const all=items.map(geometry),e=extent(all,k)
    const distribute=op.startsWith('space')
    const gap=(e[2]-e[0]-all.reduce((n,g)=>n+g[d],0))/(items.length-1)
    if(distribute&&gap<0)note.textContent='선택한 범위가 좁아 항목이 겹칩니다. 양 끝을 더 벌려 주세요.'
    let cursor=e[0]
    items.sort((a,b)=>geometry(a)[k]-geometry(b)[k])
    for(const l of items){
      const g=geometry(l)
      const target=distribute?cursor+g[d]/2:op.startsWith('mid')?e[1]:['left','top'].includes(op)?e[0]+g[d]/2:e[2]-g[d]/2
      translateItems([l],k==='x'?target-g[k]:0,k==='y'?target-g[k]:0)
      cursor+=g[d]+gap
    }
  }
  updatePositions();paint()
}
function beginLayoutDrag(x,y){
  const items=selection()
  layoutDrag={x,y,items,orig:items.map(l=>({x:l.x,y:l.y})),others:[...layers,...boxes].filter(l=>!items.includes(l)&&!l.pathList).map(geometry)}
}
function shiftLayout(x,y){
  if(!layoutDrag)return
  const {items,orig,others}=layoutDrag
  items.forEach((l,i)=>Object.assign(l,orig[i]))
  translateItems(items,x-layoutDrag.x,y-layoutDrag.y)
  guideLines=[]
  if($('magnet').checked||$('showGuides').checked){
    for(const k of ['x','y']){
      const pixels=k==='x'?view.clientWidth:view.clientHeight
      const e=extent(items.map(geometry),k)
      const ranges=others.map(g=>extent([g],k))
      let best=($('magnet').checked?6:1)/pixels,hit
      function consider(delta,at,segments){
        if(Math.abs(delta)>=best)return
        best=Math.abs(delta);hit={k,at,delta,segments}
      }
      for(const ref of [[0,.5,1],...ranges]){
        for(const i of [1,0,2])consider(ref[i]-e[i],ref[i])
      }
      const before=ranges.filter(r=>r[2]<=e[0]).sort((a,b)=>b[2]-a[2])
      const after=ranges.filter(r=>r[0]>=e[2]).sort((a,b)=>a[0]-b[0])
      if(before.length&&after.length){
        const a=before[0][2],b=after[0][0],delta=(a+b)/2-e[1]
        consider(delta,null,[[a,e[0]+delta],[e[2]+delta,b]])
      }
      for(const sign of [-1,1]){
        const [near,far]=sign<0?before:after
        if(!far)continue
        const a=sign<0?2:0,b=2-a,gap=near[b]-far[a]
        if(gap*sign>0)continue
        const target=near[a]+gap
        consider(target-e[b],null,[[far[a],near[b]],[near[a],target]])
      }
      if(hit){
        if($('magnet').checked)translateItems(items,k==='x'?hit.delta:0,k==='y'?hit.delta:0)
        guideLines.push(hit)
      }
    }
  }
  updatePositions()
}
function endLayoutDrag(){
  layoutDrag=null;drag=null
  if(guideLines.length){guideLines=[];paint()}
}
function drawLayout(){
  if((editing==='paper'||editing==='photo'))return
  layoutUI()
  if(original||!editing||!primary()||primary().pathList)return
  const w=view.width,h=view.height,c=view.getContext('2d'),scale=w/view.clientWidth
  c.save()
  c.lineWidth=scale;c.strokeStyle='#5fffc6';c.setLineDash([4*scale,3*scale])
  for(const l of extraItems){
    if(!isShown(l))continue
    const g=geometry(l)
    c.strokeRect((g.x-g.w/2)*w,(g.y-g.h/2)*h,g.w*w,g.h*h)
  }
  if($('showGuides').checked)for(const {k,at,segments} of guideLines){
    const horizontal=k==='x',size=horizontal?w:h,cross=horizontal?h:w
    c.save()
    if(!horizontal)c.transform(0,1,1,0,0,0)
    c.strokeStyle=segments?'#ffe068':'#fa74e4'
    c.shadowColor='#121212';c.shadowBlur=scale*2
    c.beginPath()
    if(segments){
      c.setLineDash([])
      const center=extent(layoutDrag.items.map(geometry),horizontal?'y':'x')[1]*cross
      for(const [a,b] of segments){
        c.moveTo(a*size,center);c.lineTo(b*size,center)
        for(const t of [a,b]){c.moveTo(t*size,center-scale*5);c.lineTo(t*size,center+scale*5)}
      }
    }else{c.moveTo(at*size,0);c.lineTo(at*size,cross)}
    c.stroke();c.restore()
  }
  c.restore()
}
