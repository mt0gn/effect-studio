const paperTypes=[
 ['가로 띠','M2 10L9 8L14 10L26 7L38 9V23L30 22L19 24L11 22L2 24Z'],
 ['세로 띠','M13 1H27L25 9L28 17L26 29H12L14 23L12 15L14 8Z'],
 ['대각선','M1 19L12 14L16 10L34 2L39 12L27 17L22 21L6 28Z'],
 ['상하 분할','M2 2H38V12L31 16L24 13L14 18L2 15Z'],
 ['좌우 분할','M4 2H20L18 8L23 16L19 23L21 28H4Z'],
 ['포스터','M6 6L32 2L36 25L10 28Z'],
 ['종이 조각','M4 8L15 4L22 6L34 2L38 18L30 26L14 28L5 21Z'],
 ['찢어진 구멍','M7 9L16 2L23 5L32 4L37 15L32 24L20 28L7 24L3 16Z'],
 ['직접 그리기','M19 23Q0 29 4 12T28 7M14 21L17 15L32 2L37 7L21 20Z']
]
const pieces=[],paperHistory=[],paperControls={}
let piece,panPaper=false,freeDrawing=false,paperDrag,paperSerial=0
function copyPaper(p){
 return {...p,adjustments:structuredClone(p.adjustments),stack:structuredClone(p.stack)}
}
function paperSave(){
  paperHistory.push([pieces.map(copyPaper),piece?.id])
  if(paperHistory.length>25)paperHistory.shift()
  $('paperUndo').disabled=false
}
function paperUI(){
  $('paperUndo').disabled=!paperHistory.length
  $('paperPanel').hidden=!piece
  $('paperHint').textContent=freeDrawing?'사진 위에 원하는 조각의 윤곽을 그리세요. 손을 떼면 자동으로 닫힙니다.':!piece?'모양을 눌러 현재 사진으로 시작하세요. 다른 사진도 넣을 수 있어요.':panPaper?'조각 안을 끌어 사진 위치를 바꾸세요. 더 넓게 이동하려면 확대하세요.':'안쪽을 끌면 이동하고 흰 점을 끌면 크기가 바뀝니다. 사진 이동으로 안쪽 구도를 바꾸세요.'
  $('paperShapes').children[8].setAttribute('aria-pressed',freeDrawing)
  if(!piece)return
  maskUI()
  $('paperList').replaceChildren(...pieces.map((p,i)=>new Option((i+1)+' · '+paperTypes[p.type][0]+(p.img?' / 외부 사진':''),p.id)))
  $('paperList').value=piece.id
  $('paperUp').disabled=piece===pieces.at(-1)
  $('paperDown').disabled=piece===pieces[0]
  $('paperMove').setAttribute('aria-pressed',!panPaper)
  $('paperPan').setAttribute('aria-pressed',panPaper)
  $('paperInk').value=piece.ink
  $('paperFx').value=piece.fx
  pictureControls(piece,'paper');paperGraphics()
  for(const [key,el] of Object.entries(paperControls))setRange(el,piece[key])
}
function paperSelect(p,pan=false){
  maskTool="";maskDraft=[];paperMulti.clear();piece=p;freeDrawing=false;panPaper=pan
  paperUI()
  if(original){original=false;render()}else if(photo)paint()
}
function paperAdd(type,custom){
  paperSave()
  const [w,h,angle]=[[110,22,0],[26,110,0],[145,23,-22],[110,54,0],[54,110,0],[48,43,-9],[51,42,0],[47,38,0],[50,40,0]][type]||[39,37,5]
  const p={type,mask:[],inverse:false,rotation:0,opacity:100,texture:0,soft:0,blend:'source-over',id:++paperSerial,img:null,x:type===4?.23:.5,y:type===3?.23:.5,
    w,h,angle,zoom:type<3?148:110,panX:0,panY:0,rough:58,edge:9,variation:85,fiber:60,
    shadow:42,distance:8,ink:'#fffaf1',fx:'source',seed:Math.random(),...custom}
  if(type===3||type===4){
    const {iw,ih,mx,my}=paperBounds(p,photo.width,photo.height)
    p.panX=mx?Math.min(1,(.5-p.x)*iw/mx):0
    p.panY=my?Math.min(1,(.5-p.y)*ih/my):0
  }
  pieces.push(p);paperSelect(p)
}
function initPaper(){
  $('paperTab').onclick=()=>tab('paper')
  paperTypes.forEach(([name,path],i)=>{
    const b=document.createElement('button')
    b.innerHTML='<svg viewBox="0 0 40 30"><path d="'+path+'"/></svg>'+name
    b.onclick=()=>{
      if(i!==8)return paperAdd(i)
      freeDrawing=!freeDrawing;paperUI();paint()
    }
    $('paperShapes').append(b)
  })
  for(const [key,name,min,max] of [['zoom','사진 확대 (%)',100,450],['w','조각 너비',3,200],['h','조각 높이',3,200],['angle','회전 각도',-180,180],['rough','거칠기',0,100],['edge','종이 단면 두께',0,35],['variation','두께 변화',0,100],['fiber','섬유 질감',0,100],['shadow','그림자 강도',0,100],['distance','그림자 거리',0,45]]){
    const el=paperControls[key]=slider(['zoom','w','h','angle'].includes(key)?'paperTransform':'paperEdges',name,max,min)
    el.onpointerdown=paperSave;el.onkeydown=paperSave
    el.oninput=()=>{piece[key]=+el.value;setRange(el,el.value);refresh()}
  }
  $('paperList').onchange=()=>paperSelect(pieces.find(p=>p.id===+$('paperList').value))
  $('paperMove').onclick=()=>paperSelect(piece)
  $('paperPan').onclick=()=>paperSelect(piece,true)
  $('paperUndo').onclick=()=>{
    const [list,id]=paperHistory.pop()
    pieces.splice(0,pieces.length,...list);paperSelect(pieces.find(p=>p.id===id))
  }
  $('paperCopy').onclick=()=>{
    paperSave()
    const p={...copyPaper(piece),id:++paperSerial,x:unit(piece.x+.04),y:unit(piece.y+.06)}
    pieces.push(p);paperSelect(p)
  }
  $('paperDelete').onclick=()=>{paperSave();pieces.splice(pieces.indexOf(piece),1);paperSelect(pieces.at(-1))}
  for(const [id,d] of [['paperUp',1],['paperDown',-1]])$(id).onclick=()=>{
    paperSave()
    const i=pieces.indexOf(piece);pieces.splice(i,1);pieces.splice(i+d,0,piece);paperSelect(piece)
  }
  $('paperSeed').onclick=()=>{paperSave();piece.seed=Math.random();refresh()}
  $('paperInk').oninput=()=>{paperSave();piece.ink=$('paperInk').value;refresh()}
  effects.forEach((f,i)=>{if(!f.raw&&f.print!=='press')$('paperFx').add(new Option(f.name,i))})
  $('paperFx').onchange=()=>{paperSave();piece.fx=$('paperFx').value;pictureControls(piece,'paper');refresh()}
  $('paperOriginal').onclick=()=>{paperSave();piece.img=null;piece.panX=piece.panY=0;paperSelect(piece)}
  $('paperUpload').onclick=()=>$('paperFile').click()
  $('paperFile').onchange=async e=>{
    const target=piece,file=e.target.files[0];e.target.value=''
    if(!file)return
    const img=new Image();img.src=await readURL(file)
    try{
      await img.decode()
      if(!pieces.includes(target))return
      paperSave();target.img=img;target.panX=target.panY=0;target.zoom=105;paperSelect(target,true);checkpoint()
    }catch{alert('사진을 읽지 못했습니다. 다른 파일을 선택하세요.')}

  }
}
function paperBounds(p,w,h){
  const a=w*p.w/200,b=h*p.h/200,r=p.angle*Math.PI/180
  const bleed=Math.min(a,b)*.16*p.rough/100
  const img=p.img||photo,theta=p.rotation*Math.PI/180,c=Math.abs(Math.cos(theta)),t=Math.abs(Math.sin(theta))
  const A=(a+bleed)*c+(b+bleed)*t,B=(a+bleed)*t+(b+bleed)*c
  const k=Math.max(2*A/img.width,2*B/img.height)*p.zoom/100
  const iw=k*img.width,ih=k*img.height
  return {a,b,r,iw,ih,bleed,mx:Math.max(0,iw/2-A),my:Math.max(0,ih/2-B)}
}
function paperOutline(p,a,b){
  const path=new Path2D(),pts=[]
  let seed=Math.floor(p.seed*2147483647)
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296-.5)
  const S=Math.min(a,b),rough=S*p.rough/100
  function add(x,y){pts.push([x,y]);path.lineTo(x,y)}
  function edge(x,y,X,Y,amt){
    const dx=X-x,dy=Y-y,len=Math.hypot(dx,dy)||1
    const steps=Math.max(1,Math.min(1800,Math.ceil(len/S*125)))
    let small=0
    const phase=rand()*20
    for(let n=0;n<steps;n++){
      const u=n/steps,t=u*len/S
      small=.6*small+.4*rand()
      const z=(.065*Math.sin(t*3+phase)+.038*Math.sin(t*9.4+phase)+.019*Math.sin(t*24+phase)+.062*small+.027*rand())*amt*Math.min(1,u*10,(1-u)*10)
      add(x+dx*u-dy/len*z,y+dy*u+dx/len*z)
    }
  }
  if(p.type===10){
    for(const [x,y,X,Y] of [[-a,-b,a,-b],[a,-b,a,b],[a,b,-a,b],[-a,b,-a,-b]]){
      const len=Math.hypot(X-x,Y-y),count=Math.max(2,Math.round(len/S*9))
      for(let i=0;i<count*16;i++){
        const u=i/(count*16),z=Math.max(0,Math.sin(i*Math.PI/8))*S*.055
        add(x+(X-x)*u-(Y-y)*z/len,y+(Y-y)*u+(X-x)*z/len)
      }
    }
  }else if(p.type===7){
    for(let i=0;i<700;i++){
      const t=i*Math.PI/350,q=.86+p.rough/100*(.085*Math.sin(t*5+p.seed*7)+.06*Math.sin(t*9)+.028*Math.sin(t*19)+.055*rand())
      add(a*q*Math.cos(t),b*q*Math.sin(t))
    }
  }else{
    const poly=p.poly||(p.type===6?[[-.96,-.54],[-.4,-.94],[.11,-.72],[.9,-.87],[.98,.33],[.56,.91],[-.53,.8],[-.92,.41]]:[[-1,-1],[1,-1],[1,1],[-1,1]])
    poly.forEach(([x,y],i)=>{
      const [X,Y]=poly[(i+1)%poly.length]
      const straight=p.type===3&&i!==2||p.type===4&&i!==1
      edge(x*a,y*b,X*a,Y*b,straight?0:p.poly?rough*.37:rough)
    })
  }
  path.closePath()
  return {path,pts,rand}
}
const paperPreview=new WeakMap()
function paperImage(p,a,b,preview){
  const {iw,ih,mx,my,bleed}=paperBounds(p,a*200/p.w,b*200/p.h)
  a+=bleed;b+=bleed
  const img=p.img||photo,key=[a,b,p.panX,p.panY,p.zoom,p.fx,p.rotation,p.flipX,p.flipY,p.texture,p.ink,p.seed,JSON.stringify([p.adjustments?.[p.fx],p.stack])].join()
  const cached=paperPreview.get(p)
  if(preview&&cached?.img===img&&cached.key===key)return cached.c
  const c=makeLayer(Math.ceil(a*2),Math.ceil(b*2)),g=c.getContext('2d')
  if(p.type===11||p.type===12){
    g.fillStyle=p.ink;g.fillRect(0,0,c.width,c.height)
    g.strokeStyle='#6578a65c';g.lineWidth=b*.008
    if(p.type===12)for(let j=1;j<12;j++){g.beginPath();g.moveTo(0,j*b/6);g.lineTo(2*a,j*b/6);g.stroke()}
  }else{
    g.save()
    if(p.type===13){
      g.fillStyle=p.ink;g.fillRect(0,0,c.width,c.height)
      g.beginPath();g.rect(a*.09,b*.09,a*1.82,b*1.53);g.clip()
    }
    g.translate(a,b);g.rotate(p.rotation*Math.PI/180)
    g.translate(mx*p.panX,my*p.panY);g.scale(p.flipX?-1:1,p.flipY?-1:1)
    g.drawImage(img,-iw/2,-ih/2,iw,ih);g.restore()
  }
  const cfg=pictureSettings(p),f=layerEffect(p)
  if(f||cfg.values[0]!==25||cfg.values[1]!==0){
    const tmp=document.createElement('canvas')
    filter(tmp,Infinity,f||{raw:true},cfg.values,false,c,cfg)
    g.clearRect(0,0,c.width,c.height);g.drawImage(tmp,0,0)
  }
  if(p.fx==='dots'){
    const frame=g.getImageData(0,0,c.width,c.height),d=frame.data
    const frequency=2*Math.PI/Math.max(3,Math.min(a,b)*.045*cfg.dotSize/19)
    const theta=(cfg.dotAngle-45)*Math.PI/180,cs=Math.cos(theta),sn=Math.sin(theta)
    for(let y=0,i=0;y<c.height;y++)for(let x=0;x<c.width;x++,i+=4){
      const tone=(d[i]*.24+d[i+1]*.67+d[i+2]*.09)/255
      const screen=.5+.25*(Math.cos(((x+y)*cs+(y-x)*sn)*frequency)+Math.cos(((y-x)*cs-(x+y)*sn)*frequency))
      d[i]=d[i+1]=d[i+2]=255*unit((tone-screen)*7+.5)
    }
    g.putImageData(frame,0,0)
  }else if(!f&&p.fx!=='source')mapColors(g,p.fx)
  if(p.stack?.length)applyGraphics(c,p.stack)
  if(p.texture)applyGraphics(c,[{kind:'fiber',amount:p.texture,alpha:100}])
  if(preview)paperPreview.set(p,{img,key,c})
  return c
}
// The exposed paper follows its own seeded edge, independent of the photo mask.
function tornBacking(p,pts,thick,side){
  const outer=new Path2D(),rim=[],n=pts.length
  const amount=p.variation/100
  let winding=0
  for(let i=0;i<n;i++){
    const [x,y]=pts[i],[X,Y]=pts[(i+1)%n]
    winding+=x*Y-X*y
  }
  const sign=winding<0?-1:1
  function hash(k){
    const v=Math.sin(k*127.1+p.seed*913.47)*43758.5453
    return (v-Math.floor(v))*2-1
  }
  function noise(t){
    const k=Math.floor(t),u=t-k
    return hash(k)+(hash(k+1)-hash(k))*u*u*(3-2*u)
  }
  let distance=0
  for(let i=0;i<n;i++){
    const [x,y]=pts[i],[px,py]=pts[(i+n-1)%n]
    distance+=Math.hypot(x-px,y-py)
    const t=distance/side
    // Estimate the normal over several samples to avoid spikes on fine fibres.
    const [ax,ay]=pts[(i+n-5)%n],[bx,by]=pts[(i+5)%n]
    const len=Math.hypot(bx-ax,by-ay)||1
    const nx=sign*(by-ay)/len,ny=sign*(ax-bx)/len
    const swell=.77+1.12*noise(t*9)+.61*noise(t*26+83)+.26*noise(t*91+274)+.16*hash(i+438)
    const width=thick*((1-amount)+amount*Math.max(0,swell))
    const X=x+nx*width,Y=y+ny*width
    outer.lineTo(X,Y)
    rim.push([X,Y,nx,ny,width])
  }
  outer.closePath()
  return {outer,rim}
}
function drawPaper(canvas,subset=pieces){if(!original)compositePaper(canvas,subset)}
function paperContent(canvas,subset,preview){
  if(original)return
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height,s=Math.min(w,h)
  for(const p of subset){
    const {a,b,r,bleed}=paperBounds(p,w,h),{path,pts,rand}=paperOutline(p,a,b)
    const thick=s*p.edge/1000,dist=s*p.distance/1000
    g.save();g.translate(p.x*w,p.y*h);g.rotate(r)
    g.lineJoin='round';g.fillStyle=g.strokeStyle=p.ink
    g.shadowColor='rgba(0,0,0,'+p.shadow/100+')'
    g.shadowBlur=s*.012;g.shadowOffsetX=dist*.45;g.shadowOffsetY=dist
    const backing=thick?tornBacking(p,pts,thick,s):null
    g.fill(backing?backing.outer:path)
    g.shadowColor='transparent'
    if(backing&&p.fiber){
      g.lineWidth=s*.00078
      for(const [x,y,nx,ny,width] of backing.rim){
        const d=Math.min(width,thick)*p.fiber/100
        if(!d)continue
        const drift=rand()*d*.62,len=(rand()+.25)*d*.85
        g.globalAlpha=.38+rand()*.57
        g.strokeStyle=rand()<-.22?'#847969':p.ink
        g.beginPath();g.moveTo(x-nx*d*.48,y-ny*d*.48)
        g.lineTo(x+nx*len-ny*drift,y+ny*len+nx*drift);g.stroke()
      }
      g.globalAlpha=1
    }
    g.clip(path)
    const source=paperImage(p,a,b,preview)
    g.drawImage(source,-a-bleed,-b-bleed,2*(a+bleed),2*(b+bleed))
    if(p.type===7){
      g.shadowColor='rgba(0,0,0,'+p.shadow/100+')';g.shadowBlur=s*.024
      g.shadowOffsetX=dist;g.shadowOffsetY=dist;g.strokeStyle='#21190f';g.lineWidth=s*.004;g.stroke(path)
    }
    g.restore()
  }
}
function paperGuides(){
  if(editing!=='paper'||original)return
  const w=view.width,h=view.height,g=view.getContext('2d'),k=w/view.clientWidth
  g.save();g.strokeStyle='#61ffd0';g.lineWidth=k*1.5;g.setLineDash([4*k,3*k])
  if(paperDrag?.points){
    g.beginPath()
    for(const [x,y] of paperDrag.points)g.lineTo(x*w,y*h)
    g.stroke()
  }else if(piece&&!freeDrawing){
    const {a,b,r}=paperBounds(piece,w,h)
    g.translate(piece.x*w,piece.y*h);g.rotate(r)
    if(maskTool)maskGuides(g,a,b,k)
    else if(panPaper)g.stroke(paperOutline(piece,a,b).path)
    else{
      g.strokeRect(-a,-b,2*a,2*b);g.setLineDash([]);g.fillStyle='white';g.strokeStyle='#141414'
      g.rotate(-r);g.translate(-piece.x*w,-piece.y*h)
      paintHandles(g,visibleHandles(piece.x*w,piece.y*h,a,b,r,w,h,k,true),k)
    }
  }
  g.restore()
}
function movePaper(x,y,start){
  if(piece&&!isShown(piece)&&(maskTool||panPaper)&&!freeDrawing)return
  if(piece&&maskTool&&!freeDrawing)return maskPoint(x,y,start)
  const w=view.width,h=view.height,k=w/view.clientWidth
  if(start){
    paperDrag=null
    if(freeDrawing){paperDrag={points:[[x,y]]};return}
    const hits=panPaper?[piece]:[piece,...pieces.slice().reverse().filter(p=>p!==piece)]
    for(const p of hits){
      if(!p||!isShown(p))continue
      const {a,b,r,mx,my}=paperBounds(p,w,h),c=Math.cos(r),t=Math.sin(r)
      const dx=(x-p.x)*w,dy=(y-p.y)*h,u=c*dx+t*dy,v=c*dy-t*dx
      let i=0,j=0
      if(!panPaper&&p===piece){
        const hit=hitHandle(visibleHandles(p.x*w,p.y*h,a,b,r,w,h,k,true),x*w,y*h,k)
        if(hit){i=hit.i;j=hit.j}
      }
      if(!i&&!j&&!view.getContext('2d').isPointInPath(paperOutline(p,a,b).path,u,v))continue
      if(piece!==p)paperSelect(p)
      paperDrag={x,y,c,t,a,b,mx,my,i,j,group:groupItems().map(l=>[l,l.x,l.y]),initial:{...p}}
      return
    }
    return
  }
  const d=paperDrag
  if(!d)return
  if(d.points){
    const [u,v]=d.points.at(-1)
    if(Math.hypot((x-u)*w,(y-v)*h)>5*k){d.points.push([x,y]);paint()}
    return
  }
  if(!d.saved){paperSave();d.saved=true}
  const {i,j,a,b,c,t,initial:p}=d
  const dx=x-d.x,dy=y-d.y,u=c*dx*w+t*dy*h,v=c*dy*h-t*dx*w
  if(panPaper){
    const clamp=n=>Math.max(-1,Math.min(1,n))
    const theta=p.rotation*Math.PI/180
    if(d.mx>0)piece.panX=clamp(p.panX+(u*Math.cos(theta)+v*Math.sin(theta))/d.mx)
    if(d.my>0)piece.panY=clamp(p.panY+(v*Math.cos(theta)-u*Math.sin(theta))/d.my)
  }else if(i||j){
    const A=Math.max(.015*w,Math.min(w,a+i*u/2)),B=Math.max(.015*h,Math.min(h,b+j*v/2))
    piece.w=200*A/w;piece.h=200*B/h
    piece.x=unit(p.x+(i*(A-a)*c-j*(B-b)*t)/w)
    piece.y=unit(p.y+(i*(A-a)*t+j*(B-b)*c)/h)
    for(const key of ['w','h'])setRange(paperControls[key],Math.round(piece[key]))
  }else{for(const [l,x,y] of d.group){l.x=unit(x+dx);l.y=unit(y+dy)}}
  paint()
}
function finishPaper(){
  maskStroke=null
  const pts=paperDrag?.points
  paperDrag=null
  if(!pts)return
  const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1])
  const left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top
  if(w<.03||h<.03||pts.length<3){paint();return}
  paperAdd(8,{x:left+w/2,y:top+h/2,w:w*100,h:h*100,poly:pts.map(([x,y])=>[(x-left)*2/w-1,(y-top)*2/h-1])})
}
