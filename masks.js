let maskTool='',maskDraft=[],maskStroke=null,paperMulti=new Set(),maskBrush
const morePaper=[
 ['찢긴 모서리',[[ -1,-1],[1,-1],[.69,-.58],[.55,-.13],[.15,.07],[-.13,.56],[-1,1]]],
 ['우표',null],['마스킹 테이프',null],['메모지',null],['폴라로이드',null]
]
function initMasks(){
  for(const [i,[name,poly]] of morePaper.entries()){
    paperTypes.push([name])
    const b=document.createElement('button');b.textContent=name
    b.onclick=()=>paperAdd(i+9,{poly,w:i===2?48:39,h:i===2?8:37,angle:i===2?-9:5,rough:[65,0,40,12,0][i],edge:i===2?0:4,opacity:i===2?72:100,texture:50})
    const paths=['M5 3H35L29 10L30 15L15 21L5 27Z','M7 3H33V27H7Z M11 7H29V23H11Z','M3 13L36 6L37 17L5 24Z','M6 3H34V27H6Z M10 10H30M10 15H30M10 20H24','M8 2H32V28H8Z M11 5H29V21H11Z']
    b.innerHTML='<svg viewBox="0 0 40 30"><path d="'+paths[i]+'"/></svg>'+name
    $('paperShapes').append(b)
  }
  $('paperExtensions').innerHTML=`
  <details class=toolbox open><summary>마스크</summary>
  <div class=row id=maskTools><button data-m=pen>펜</button><button data-m=poly>다각형</button><button data-m=brush>브러시</button><button data-m=erase>지우개</button></div>
  <p id=maskHelp>조각 위에 표시할 부분을 지정하세요.</p>
  <div class=row><button id=maskFinish>경로 닫기</button><button id=maskReverse>반전</button><button id=maskReset>초기화</button></div>
  <div id=maskSettings></div></details>
  <details class=toolbox open><summary>합성과 사진 변형</summary>
  <label class=row>혼합<select id=paperBlend><option value=source-over>기본</option><option value=multiply>곱하기</option><option value=screen>스크린</option><option value=overlay>오버레이</option><option value=soft-light>부드러운 빛</option><option value=difference>차이</option></select></label>
  <div class=row><button id=flipX>사진 좌우 반전</button><button id=flipY>사진 상하 반전</button></div>
  <div id=blendSettings></div></details>
  <details class=toolbox><summary>여러 조각 선택 · 그룹</summary><div id=groupList class=row></div>
  <div class=row><button id=joinPieces>그룹 묶기</button><button id=splitPieces>그룹 풀기</button></div><p>선택한 조각을 함께 이동합니다. 묶은 조각은 다시 선택해도 같이 움직입니다.</p></details>`
  maskBrush=slider('maskSettings','브러시 크기',65,1);setRange(maskBrush,13)
  for(const [k,name,max,min] of [['soft','경계 부드럽게',100,0],['opacity','불투명도',100,0],['rotation','사진 회전',180,-180],['texture','종이 질감',100,0]]){
    const el=paperControls[k]=slider(k==='soft'?'maskSettings':'blendSettings',name,max,min)
    el.onpointerdown=paperSave;el.onkeydown=paperSave
    el.oninput=()=>{piece[k]=+el.value;setRange(el,el.value);refresh()}
  }
  for(const b of $('maskTools').children)b.onclick=()=>{
    maskTool=maskTool===b.dataset.m?'':b.dataset.m;maskDraft=[];freeDrawing=false;maskUI();refresh()
  }
  $('maskFinish').onclick=()=>{
    if(maskDraft.length<3)return notifyES('세 점 이상 지정하세요.')
    paperSave();piece.mask=[...(piece.mask||[]),{kind:'path',pts:maskDraft}]
    maskTool='';maskDraft=[];maskUI();refresh()
  }
  $('maskReverse').onclick=()=>{paperSave();piece.inverse=!piece.inverse;maskUI();refresh()}
  $('maskReset').onclick=()=>{paperSave();piece.mask=[];piece.inverse=false;piece.soft=0;paperSelect(piece)}
  $('paperBlend').onchange=()=>{paperSave();piece.blend=$('paperBlend').value;refresh()}
  for(const k of ['flipX','flipY'])$(k).onclick=()=>{paperSave();piece[k]=!piece[k];maskUI();refresh()}
  for(const [id,join] of [['joinPieces',true],['splitPieces',false]])$(id).onclick=()=>{
    paperSave()
    const group=join?crypto.randomUUID():null
    for(const p of groupItems())p.group=group
    paperMulti.clear();maskUI();refresh()
  }
}
function groupItems(){
  const set=pieces.filter(p=>p===piece||paperMulti.has(p.id))
  const groups=new Set(set.map(p=>p.group).filter(Boolean))
  return pieces.filter(p=>set.includes(p)||groups.has(p.group))
}
function maskUI(){
  if(!piece)return
  for(const b of $('maskTools').children)b.setAttribute('aria-pressed',maskTool===b.dataset.m)
  $('maskHelp').textContent=maskTool==='pen'?'클릭으로 점을 찍고 드래그로 곡률을 정한 뒤 경로를 닫으세요.':maskTool==='poly'?'꼭짓점을 찍고 경로 닫기를 누르세요.':maskTool?'조각에 칠하세요. 도구를 다시 누르면 이동으로 돌아갑니다.':'조각 위에 표시할 부분을 지정하세요.'
  $('maskFinish').hidden=!['pen','poly'].includes(maskTool)
  maskBrush.parentNode.hidden=!['brush','erase'].includes(maskTool)
  $('maskReverse').setAttribute('aria-pressed',!!piece.inverse)
  $('paperBlend').value=piece.blend
  for(const k of ['flipX','flipY'])$(k).setAttribute('aria-pressed',!!piece[k])
  $('groupList').replaceChildren()
  const selectedPieces=groupItems()
  $('joinPieces').disabled=selectedPieces.length<2
  for(const p of pieces){
    const b=document.createElement('button');b.textContent=p.id+' '+paperTypes[p.type][0]
    b.setAttribute('aria-pressed',selectedPieces.includes(p))
    b.onclick=()=>{if(paperMulti.has(p.id))paperMulti.delete(p.id);else paperMulti.add(p.id);maskUI();paint()}
    $('groupList').append(b)
  }
}
function maskPoint(x,y,start){
  const w=view.width,h=view.height,{a,b,r}=paperBounds(piece,w,h)
  const dx=(x-piece.x)*w,dy=(y-piece.y)*h
  const u=(dx*Math.cos(r)+dy*Math.sin(r))/a,v=(dy*Math.cos(r)-dx*Math.sin(r))/b
  if(['pen','poly'].includes(maskTool)){
    if(start)maskDraft.push([u,v,0,0])
    else if(maskTool==='pen'&&maskDraft.length){
      const p=maskDraft.at(-1);p[2]=u-p[0];p[3]=v-p[1]
    }
  }else{
    if(start){
      paperSave()
      maskStroke={kind:maskTool,size:+maskBrush.value,pts:[]}
      piece.mask=[...(piece.mask||[]),maskStroke]
    }
    maskStroke?.pts.push([u,v])
  }
  paint()
}
function maskPath(pts,a,b,closed){
  const path=new Path2D()
  if(!pts.length)return path
  path.moveTo(pts[0][0]*a,pts[0][1]*b)
  for(let i=1;i<pts.length+(closed?1:0);i++){
    const [x,y,u,v]=pts[i-1],[X,Y,U,V]=pts[i%pts.length]
    path.bezierCurveTo((x+u)*a,(y+v)*b,(X-U)*a,(Y-V)*b,X*a,Y*b)
  }
  if(closed)path.closePath()
  return path
}
function compositePaper(canvas,subset){
  const w=canvas.width,h=canvas.height,g=canvas.getContext('2d')
  for(const p of subset){
    const layer=makeLayer(w,h)
    paperContent(layer,[p],canvas===view)
    if(p.mask?.length||p.inverse||p.soft){
      const {a,b,r}=paperBounds(p,w,h),mask=makeLayer(w,h),m=mask.getContext('2d')
      m.translate(p.x*w,p.y*h);m.rotate(r)
      if(!p.mask?.length||p.mask[0].kind==='erase')m.fillRect(-a,-b,2*a,2*b)
      for(const stroke of p.mask||[]){
        m.globalCompositeOperation=stroke.kind==='erase'?'destination-out':'source-over'
        if(stroke.kind==='path')m.fill(maskPath(stroke.pts,a,b,true))
        else{
          m.lineCap=m.lineJoin='round';m.lineWidth=Math.min(a,b)*stroke.size/50
          m.beginPath()
          for(const [x,y] of stroke.pts)m.lineTo(x*a,y*b)
          const [x,y]=stroke.pts.at(-1);m.lineTo(x*a+.001,y*b);m.stroke()
        }
      }
      const c=layer.getContext('2d')
      c.globalCompositeOperation=p.inverse?'destination-out':'destination-in'
      if(p.soft)c.filter='blur('+Math.min(w,h)*p.soft*.0004+'px)'
      c.drawImage(mask,0,0)
    }
    g.save();g.globalAlpha=p.opacity/100;g.globalCompositeOperation=p.blend;g.drawImage(layer,0,0);g.restore()
  }
}
function maskGuides(g,a,b,k){
  if(!maskDraft.length)return
  g.stroke(maskPath(maskDraft,a,b,false));g.fillStyle='white'
  for(const [x,y,u,v] of maskDraft){
    g.fillRect(x*a-3*k,y*b-3*k,6*k,6*k)
    g.beginPath();g.moveTo((x-u)*a,(y-v)*b);g.lineTo((x+u)*a,(y+v)*b);g.stroke()
  }
}
