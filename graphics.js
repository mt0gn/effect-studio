const graphics=[],graphicNames={riso:'리소그래프',plate:'인쇄판 어긋남',split:'RGB 분리',poster:'포스터라이즈',binary:'흑백 실루엣',copy:'복사기',bleed:'잉크 번짐',fiber:'종이 섬유',dust:'먼지',scratch:'스크래치',duo:'듀오톤',gradient:'그라데이션 맵'}
let graphicIndex=0
function graphicDefaults(kind){
  return {kind,amount:48,alpha:100,low:'#132175',mid:'#ff365a',high:'#ffe9a7'}
}
function makeGraphicEditor(prefix,anchor,target){
  const local=!!prefix
  let index=0
  const get=id=>document.getElementById(prefix+id)
  function stack(){
    return local?target()?.stack||[]:graphics
  }
  function commit(items){
    if(local){if(prefix==='paper')paperSave();if(prefix==='part')saveBoxes();target().stack=items}
    else graphics.splice(0,graphics.length,...items)
    graphicUI();schedule()
  }
  const panel=document.createElement('details')
  panel.className='toolbox';panel.id=prefix+'graphics'
  panel.innerHTML=`<summary>그래픽 효과 중첩</summary>
  <p>현재 효과 위에 목록 순서대로 적용합니다. 원본에서 시작하려면 Original을 선택하세요.</p>
  <div class=row><select id=graphicType></select><button id=gAdd>＋ 추가</button></div>
  <div id=gOptions><select id=gList aria-label="중첩 순서"></select>
  <div class=row><button id=gUp>먼저</button><button id=gDown>나중에</button><button id=gRemove>삭제</button></div>
  <div class=row id=gColors><label>어둠 <input type=color id=low></label><label>중간 <input type=color id=mid></label><label>밝음 <input type=color id=high></label></div>
  <div id=gRanges></div></div></details>`
  if(local){
    for(const el of panel.querySelectorAll('[id]'))el.id=prefix+el.id
    panel.querySelector('p').textContent=prefix==='part'?'이 영역 안에만 순서대로 적용합니다.':'선택한 사진에만 위에서 아래 순서로 적용합니다.'
  }
  anchor.after(panel)
  for(const [k,v] of Object.entries(graphicNames))get('graphicType').add(new Option(v,k))
  get('gAdd').onclick=()=>{
    const items=stack().slice()
    items.push(graphicDefaults(get('graphicType').value))
    index=items.length-1;if(!local)get('backgroundMode').value='effect';commit(items)
  }
  get('gList').onchange=()=>{index=+get('gList').value;graphicUI()}
  for(const [id,step] of [['gUp',-1],['gDown',1],['gRemove',0]])get(id).onclick=()=>{
    const items=stack().slice()
    const [item]=items.splice(index,1)
    if(step){index+=step;items.splice(index,0,item)}
    else index=Math.max(0,index-1)
    commit(items)
  }
  for(const id of ['low','mid','high'])get(id).oninput=()=>{stack()[index][id]=get(id).value;schedule()}
  function graphicUI(){
    const items=stack()

    index=Math.min(index,Math.max(0,items.length-1))
    if(!local)graphicIndex=index
    const item=items[index]
    get('gOptions').hidden=!item
    get('graphics').querySelector('summary').textContent='그래픽 효과 중첩 · '+items.length
    get('gList').replaceChildren(...items.map((o,i)=>new Option((i+1)+' · '+graphicNames[o.kind],i)))
    if(!item)return
    get('gList').selectedIndex=index
    get('gUp').disabled=!index;get('gDown').disabled=index===items.length-1
    get('gColors').hidden=!['riso','duo','gradient'].includes(item.kind)
    get('mid').parentNode.hidden=item.kind==='duo'
    for(const k of ['low','mid','high'])get(k).value=item[k]
    get('gRanges').replaceChildren()
    const label={poster:'색 단계',binary:'흑백 기준',split:'분리 거리',plate:'어긋남',gradient:'중간색 위치'}[item.kind]||'강도'
    for(const [k,name] of [['amount',label],['alpha','불투명도']]){
      const el=slider(prefix+'gRanges',name);setRange(el,item[k])
      el.oninput=()=>{item[k]=+el.value;setRange(el,el.value);schedule()}
    }
  }
  graphicUI()
  return value=>{if(value!==undefined)index=value;graphicUI()}
}
let backgroundGraphics,photoGraphics,paperGraphics
function graphicUI(){backgroundGraphics(graphicIndex)}
function initGraphics(){
  backgroundGraphics=makeGraphicEditor('',$('list'))
}
function initLayerGraphics(){
  photoGraphics=makeGraphicEditor('pic',$('picDetails'),()=>board?.items[photoIndex])
  paperGraphics=makeGraphicEditor('paper',$('paperDetails'),()=>piece)
}
function graphicRGB(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
function applyGraphics(canvas,stack=graphics){
  if(original||!stack.length)return
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,s=Math.min(w,h)
  for(const item of stack){
    const {kind,amount,alpha}=item,t=amount/100
    if(!alpha)continue
    let seed=7953
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    if(['fiber','dust','scratch'].includes(kind)){
      ctx.save();ctx.globalCompositeOperation='source-atop'
      for(let j=0;j<t*({fiber:27000,dust:3000,scratch:160}[kind]);j++){
        const x=rand()*w,y=rand()*h
        ctx.globalAlpha=alpha*.01*(.08+rand()*(kind==='fiber'?.26:.7))
        ctx.fillStyle=ctx.strokeStyle=rand()>.55?'#fff7e6':'#251a12'
        ctx.beginPath()
        if(kind==='dust'){ctx.arc(x,y,s*(.0003+.002*rand()**4),0,7);ctx.fill()}
        else{
          ctx.lineWidth=s*(.00025+.001*rand())
          ctx.moveTo(x,y)
          if(kind==='fiber')ctx.lineTo(x+s*(rand()-.5)*.03,y+s*(rand()-.5)*.03)
          else ctx.lineTo(x+s*(rand()-.5)*.022,y+h*rand()*.47)
          ctx.stroke()
        }
      }
      ctx.restore();continue
    }
    const frame=ctx.getImageData(0,0,w,h),d=frame.data,src=d.slice()
    const [low,mid,high]=[item.low,item.mid,item.high].map(graphicRGB)
    const shift=Math.round(s*t*(kind==='riso'?.009:.04)),levels=1+Math.round(t*15),pivot=.05+.9*t
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      const l=(src[i]*.24+src[i+1]*.67+src[i+2]*.09)/255
      const left=i-4*Math.min(x,shift),right=i+4*Math.min(w-x-1,shift)
      const n=rand()-.5
      for(let k=0;k<3;k++){
        let v=src[i+k]
        if(kind==='split')v=src[(k===0?left:k===2?right:i)+k]
        if(kind==='plate'){
          const j=k===0?left:k===1?i+4*w*Math.min(h-y-1,shift):right
          v=255-Math.max(0,Math.max(src[j],src[j+1],src[j+2])-src[j+k])-255+Math.max(src[i],src[i+1],src[i+2])
        }
        if(kind==='poster')v=Math.round(v*levels/255)*255/levels
        if(kind==='binary')v=l<t?0:255
        if(kind==='copy')v=(l-.5)*(1+6*t)*255+130+n*t*150
        if(kind==='bleed'){
          const r=Math.round(t*s*.009)
          for(const offset of [-Math.min(x,r),Math.min(w-1-x,r),-w*Math.min(y,r),w*Math.min(h-y-1,r)])v=Math.min(v,src[i+4*offset+k])
        }
        if(kind==='duo')v=low[k]+(high[k]-low[k])*l
        if(kind==='gradient')v=l<pivot?low[k]+(mid[k]-low[k])*l/pivot:mid[k]+(high[k]-mid[k])*(l-pivot)/(1-pivot)
        if(kind==='riso'){
          const grain=n*.27+.08*Math.sin((x+y)*660/s)
          const a=unit((.64-l+grain)*2),b=unit((.92-src[left+1]/255+grain)*1.6)
          v=(high[k]*(1-b)+mid[k]*b)*(1-a)+low[k]*a
        }
        d[i+k]+=(Math.max(0,Math.min(255,v))-src[i+k])*alpha/100
      }
    }
    ctx.putImageData(frame,0,0)
  }
}
