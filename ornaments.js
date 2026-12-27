const decorRanges={}
function styleSticker(l){
  const burst=l.type==='burst'
  Object.assign(l,{star:burst||l.type==='star',tips:burst?10:5,inner:burst?27:43,starFill:'solid',
    windowMode:'clear',badge:'none',corner:'tr',badgeSize:36,labelSide:'top'})
  if(l.star){
    Object.assign(l,{width:23,height:23*photoRatio(),ink:burst?'#8ca4d1':'#900e1d'})
  }
  if(l.type==='window')Object.assign(l,{label:true,windowMode:'photo',text:'FOCUS '+String(l.id).padStart(2,'0'),
    labelSide:'bottom',ink:'#839ec8',font:15,width:49,height:17})
}
function photoRatio(){return photo?Math.min(5,photo.width/photo.height):1}
function initDecor(){
  for(const k of ['windowMode','badge','corner','labelSide','starFill']){
    $(k).onchange=()=>{snapshot();current[k]=$(k).value;decorUI(current);refresh()}
  }
  for(const [k,name,min,max] of [['tips','별 꼭짓점 수',3,32],['inner','별 안쪽 반경',5,95],['badgeSize','장식 크기',6,150]]){
    const el=decorRanges[k]=slider('options',name,max,min)
    $('options').insertBefore(el.parentNode,$('lineStyle'))
    el.onpointerdown=snapshot;el.onkeydown=snapshot
    el.oninput=()=>{current[k]=+el.value;setRange(el,el.value);refresh()}
  }
  view.addEventListener('pointermove',e=>{
    if(editing!==true||!current||original){view.style.cursor='';return}
    const rect=view.getBoundingClientRect()
    const h=drag?.handle||handleAt((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height)
    view.style.cursor=h?['ew','nwse','ns','nesw'][(Math.round((Math.atan2(h.j,h.i)+h.r)*4/Math.PI)+8)%4]+'-resize':'move'
  })
}
function decorUI(l){
  const frame=['window','tag','poster','box'].includes(l.type)
  $('frameDecor').hidden=!frame
  $('corner').parentNode.hidden=l.badge==='none'
  $('starStyle').hidden=!l.star
  for(const k of ['windowMode','badge','corner','labelSide','starFill'])$(k).value=l[k]
  for(const [k,el] of Object.entries(decorRanges)){
    el.parentNode.hidden=k==='badgeSize'?(!frame||l.badge==='none'):!l.star
    setRange(el,l[k])
  }
}
function drawStar(g,a,b,n,inner,outline){
  g.beginPath()
  for(let i=0;i<n*2;i++){
    const t=i*Math.PI/n-Math.PI/2,k=i%2?inner:1
    g.lineTo(Math.cos(t)*a*k,Math.sin(t)*b*k)
  }
  g.closePath()
  if(outline){g.lineJoin='round';g.stroke()}else g.fill()
}
function labelRect(g,l,a,b,s){
  const f=s*l.font/1000
  g.font='bold '+f+'px Arial, sans-serif'
  const width=g.measureText(l.text).width+f*.6
  return {f,width,left:l.align==='right'?a-width:l.align==='center'?-width/2:-a,top:l.labelSide==='bottom'?b:-b-f*1.4}
}
function hitLabel(l,X,Y,a,b,s){
  if(!l.label||!l.text)return false
  const {f,width,left,top}=labelRect(view.getContext('2d'),l,a,b,s)
  return X>=left&&X<=left+width&&Y>=top&&Y<=top+f*1.4
}
function drawLabelAndBadge(g,l,a,b,s){
  if(l.label&&l.text){
    g.save()
    const {f,width,left,top}=labelRect(g,l,a,b,s)
    g.fillRect(left,top,width,f*1.4)
    const [red,green,blue]=[1,3,5].map(i=>parseInt(l.ink.slice(i,i+2),16))
    g.fillStyle=red*.3+green*.59+blue*.11>160?'#080909':'#fff'
    g.shadowBlur=0;g.textBaseline='middle';g.fillText(l.text,left+f*.3,top+f*.7)
    g.restore()
  }
  if(l.badge==='none')return
  const r=s*l.badgeSize/2000
  for(const pos of ['tl','tr','bl','br']){
    if(l.corner!=='all'&&l.corner!==pos)continue
    g.save();g.translate(pos[1]==='l'?-a:a,pos[0]==='t'?-b:b)
    if(l.badge==='square')g.fillRect(-r,-r,2*r,2*r)
    else if(l.badge==='dot'){g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill()}
    else drawStar(g,r,r,l.badge==='star'?5:10,l.badge==='star'?.43:.27,false)
    g.restore()
  }
}
function handlePairs(l){
  if(l.type==='line')return [[-1,0],[1,0]]
  const pairs=[[-1,-1],[1,-1],[1,1],[-1,1]]
  if(!l.shape)pairs.push([0,-1],[1,0],[0,1],[-1,0])
  return pairs
}
function drawHandles(g,l){
  const w=view.width,h=view.height,{a,b,r}=bounds(l,w,h),k=w/view.clientWidth
  g.save();g.translate(w*l.x,h*l.y);g.rotate(r)
  g.strokeStyle='#111';g.fillStyle='#fff';g.lineWidth=k
  for(const [i,j] of handlePairs(l)){
    g.fillRect(i*a-4*k,j*b-4*k,8*k,8*k);g.strokeRect(i*a-4*k,j*b-4*k,8*k,8*k)
  }
  g.restore()
}
function handleAt(u,v){
  const w=view.width,h=view.height,l=current,{a,b,r,s}=bounds(l,w,h)
  const c=Math.cos(r),t=Math.sin(r),x=w*(u-l.x),y=h*(v-l.y)
  let best=10*w/view.clientWidth,hit=null
  for(const [i,j] of handlePairs(l)){
    const dist=Math.hypot(x*c+y*t-i*a,y*c-x*t-j*b)
    if(dist<best){
      best=dist
      hit={i,j,a,b,r,s,c,t,u,v,x:l.x,y:l.y}
    }
  }
  return hit
}
function resizeSticker(h,u,v,shift){
  const {i,j,c,t,a,b,s}=h,w=view.width,height=view.height
  const dx=(u-h.u)*w,dy=(v-h.v)*height
  const ref=current.shape?s:w
  let A=Math.max(ref*.005,Math.min(ref*.75,a+i*(dx*c+dy*t)/2))
  let B=b?Math.max(height*.005,Math.min(height*.75,b+j*(dy*c-dx*t)/2)):0
  if(i&&j&&(shift||current.shape)){
    const ratio=(A*a+B*b)/(a*a+b*b)
    const k=Math.min(ref*.75/a,(current.shape?s:height)*.75/b,Math.max(ref*.005/a,(current.shape?s:height)*.005/b,ratio))
    A=a*k;B=b*k
  }
  const X=i*(A-a),Y=j*(B-b)
  current.x=unit(h.x+(X*c-Y*t)/w)
  current.y=unit(h.y+(X*t+Y*c)/height)
  current.width=A*200/ref
  if(!current.shape&&b)current.height=B*200/height
  for(const key of ['width','height'])setRange(ranges[key],Math.round(current[key]))
  updatePositions();paint()
}
