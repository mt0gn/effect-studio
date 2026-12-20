const $=id=>document.getElementById(id)
let photo, active=0, original=false, x=.5,y=.51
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
const size=slider('options','크기',100,5), angle=slider('options','각도',90,-90)
let hx=.5,hy=.5,mode=0,strokes=[]
const params=['온도 기준','중심 반경','중심 강도','픽셀 크기'].map((n,i)=>slider('heatParams',n,i===3?20:100,i===1?5:0))
const brush=slider('heatParams','브러시 크기',50,1)
function tool(m){
  mode=m
  if(m===3){$('mark').checked=true;schedule()}
  Array.from($('tools').children).forEach((b,i)=>b.setAttribute('aria-pressed',m===i))
  $('hint').textContent=['사진을 눌러 열의 중심을 옮기세요. 온도 기준을 낮추면 더 넓은 영역이 고온 색으로 바뀝니다.','뜨겁게 표현할 부분을 칠하세요.','차갑게 표현할 부분을 칠하세요.','사진을 드래그해 십자선과 프레임을 옮기세요.'][m]
  brush.parentNode.hidden=m!==1&&m!==2
}
Array.from($('tools').children).forEach((b,i)=>b.onclick=()=>tool(i))
$('undo').onclick=()=>{strokes.pop();schedule()}
$('hud').onchange=schedule
function setupHeat(f,keep){
  $('thermal').hidden=!f.lut
  if(!keep){hx=hy=.5;strokes=[]}
  if(!f.lut)return
  tool(0)
  $('hud').checked=true
  $('ramp').style.background='linear-gradient(to right,'+f.colors.map(c=>'#'+c).join(',')+')'
  ;[...params,brush].forEach((el,i)=>{
    el.value=[...f.settings,12][i]
    el.parentNode.firstElementChild.value=el.value
  })
}
function colorHeat(ctx,w,h,f,values,thumb){
  const [threshold,radius,power,pixel]=thumb?f.settings:params.map(el=>+el.value)
  const scale=Math.min(1,(pixel?1000/pixel:1600)/Math.min(w,h),2400/Math.max(w,h))
  const layer=document.createElement('canvas')
  const W=layer.width=Math.max(1,Math.round(w*scale)),H=layer.height=Math.max(1,Math.round(h*scale))
  const s=Math.min(W,H),g=layer.getContext('2d',{willReadFrequently:true})
  g.imageSmoothingQuality='high'
  g.drawImage(photo,0,0,W,H)
  g.filter='blur('+Math.max(.65,s*.004)+'px)'
  g.drawImage(layer,0,0)
  g.filter='none'
  const frame=g.getImageData(0,0,W,H),d=frame.data
  let mask
  if(!thumb&&strokes.length){
    g.clearRect(0,0,W,H)
    g.lineCap=g.lineJoin='round'
    for(const stroke of strokes){
      g.strokeStyle=stroke.mode===1?'red':'blue'
      g.lineWidth=s*stroke.width/100
      g.beginPath()
      for(const [u,v] of stroke.points)g.lineTo(u*W,v*H)
      g.lineTo(stroke.points[0][0]*W+.001,stroke.points[0][1]*H)
      g.stroke()
    }
    g.filter='blur('+Math.max(.8,s*.005)+'px)'
    g.globalCompositeOperation='copy'
    g.drawImage(layer,0,0)
    g.globalCompositeOperation='source-over'
    mask=g.getImageData(0,0,W,H).data
  }
  const gain=2**((values[0]-25)/28),slope=.8+values[1]*.026
  const cx=(thumb ? .5 : hx)*W,cy=(thumb ? .5 : hy)*H,r=s*radius/100
  for(let j=0,i=0;j<H;j++)for(let k=0;k<W;k++,i+=4){
    const l=(d[i]*.24+d[i+1]*.67+d[i+2]*.09)/255
    const focus=Math.exp(-1.8*((k-cx)**2+((j-cy)*.76)**2)/(r*r))
    const local=power/100
    let t=(l*gain-threshold/100)*slope+.48
    t=t*(1-local*.78)+local*focus*(.22+.54*Math.min(1,l*7))
    if(mask&&mask[i+3]){
      const target=mask[i]>mask[i+2]?(.55+.46*l):(.035+.21*l)
      t+=(target-t)*mask[i+3]/255
    }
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
function drawHUD(canvas){
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height,s=Math.min(w,h)
  const classic=effects[active].settings[3]>0
  g.save()
  g.strokeStyle=g.fillStyle=g.shadowColor=$('ink').value
  g.lineWidth=s*.002
  if(!classic)g.shadowBlur=s*.007
  const a=s*size.value/200,b=classic?a:a*1.48
  g.strokeRect(w*x-a,h*y-b,2*a,2*b)
  g.font='bold '+s*.023+'px monospace'
  if(classic){
    g.fillText('SPECTRAL   /   01',w*x-a,h*y-b-s*.03)
    for(let i=-4;i<=4;i++)g.fillRect(w*x+i*a/5,h*y+b,s*.002,s*(i%2?.009:.018))
  }else{
    g.fillText('IR-CAM ACTIVE',s*.045,s*.065)
    g.fillText('SCANNING...',w-s*.205,h-s*.045)
    for(const u of [0,w])for(const v of [0,h]){
      const dx=u?-1:1,dy=v?-1:1
      g.beginPath();g.moveTo(u+dx*s*.18,v+dy*s*.023)
      g.lineTo(u+dx*s*.023,v+dy*s*.023);g.lineTo(u+dx*s*.023,v+dy*s*.18);g.stroke()
    }
  }
  g.restore()
}

function select(i,reset=false){
  const keep=!reset && effects[active].lut && effects[i].lut
  active=i;original=false
  const f=effects[i]
  if(!keep){x=.5;y=.51}
  setupHeat(f,keep)
  $('mark').checked=!!(f.cross||f.lut)
  $('ink').value=f.ink||'#21ff9c'
  ;[...inputs,size,angle].forEach((el,k)=>{
    el.value=[...f.values,45,f.lut?0:-6][k]
    el.parentNode.firstElementChild.value=el.value
  })
  Array.from($('list').children).forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
  render()
}
function filter(canvas,limit,f,values,raw=false){
  const scale=Math.min(1,limit/Math.max(photo.width,photo.height))
  const w=canvas.width=Math.max(1,Math.round(photo.width*scale))
  const h=canvas.height=Math.max(1,Math.round(photo.height*scale))
  const ctx=canvas.getContext('2d')
  ctx.drawImage(photo,0,0,w,h)
  if(raw)return
  const [ev,contrast,bloom,grain]=values
  if(f.lut) colorHeat(ctx,w,h,f,values,canvas!==base&&limit!==Infinity)
  else {
  const frame=ctx.getImageData(0,0,w,h), d=frame.data
  const gain=2**((ev-25)/27), slope=1+contrast*.023
  for(let i=0;i<d.length;i+=4){
    let l=(d[i]*.24+d[i+1]*.67+d[i+2]*.09)/255
    let t=Math.max(0,Math.min(1,(l*gain-.24)*slope+.24))
    for(let c=0;c<3;c++)d[i+c]=f.low[c]+(f.high[c]-f.low[c])*t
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
    for(let k=0;k<3;k++)data[i+k]+=n
  }
  ctx.putImageData(result,0,0)
}
function overlay(canvas){
  if(original)return
  if(effects[active].lut && $('hud').checked)drawHUD(canvas)
  if(!$('mark').checked)return
  const ctx=canvas.getContext('2d'),s=Math.min(canvas.width,canvas.height),r=s*size.value/200
  ctx.save()
  ctx.translate(x*canvas.width,y*canvas.height)
  if(effects[active].lut)ctx.scale(.36,.48)
  ctx.rotate(angle.value*Math.PI/180)
  ctx.strokeStyle=ctx.shadowColor=$('ink').value
  ctx.shadowBlur=s*.005;ctx.lineWidth=s*.007
  ctx.beginPath();ctx.moveTo(-r,0);ctx.lineTo(r,0)
  ctx.rotate(.08);ctx.moveTo(0,-r*.55);ctx.lineTo(0,r*.45);ctx.stroke()
  ctx.restore()
}
function paint(){
  view.width=base.width;view.height=base.height
  view.getContext('2d').drawImage(base,0,0)
  overlay(view)
}
function render(){
  if(!photo)return
  $('options').hidden=!$('mark').checked && !(effects[active].lut && $('hud').checked)
  $('compare').setAttribute('aria-pressed',original)
  $('compare').lastChild.textContent=original?'효과 보기':'원본 보기'
  filter(base,1400,effects[active],inputs.map(el=>+el.value),original)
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
    img.src=file?URL.createObjectURL(file):sample
    try{await img.decode()}finally{if(file)URL.revokeObjectURL(img.src)}
    photo=img;strokes=[];hx=hy=.5;x=.5;y=.51
    $('info').textContent=img.width+' × '+img.height+' px'
    $('status').textContent=file?file.name.slice(0,20):'샘플 사진'
    $('list').replaceChildren()
    effects.forEach((f,i)=>{
      const button=document.createElement('button'),thumb=document.createElement('canvas')
      filter(thumb,240,f,f.values)
      button.append(thumb,f.name);button.onclick=()=>select(i)
      $('list').append(button)
    })
    original=false;render()
    Array.from($('list').children).forEach((b,j)=>b.setAttribute('aria-pressed',j===active))
  }catch(e){console.error(e);alert('사진을 열 수 없습니다. 다른 사진을 선택하세요.')}
}
$('openFile').onclick=()=>$('file').click()
$('file').onchange=e=>{if(e.target.files.length)loadPhoto(e.target.files[0]);e.target.value=''}
window.ondragover=e=>e.preventDefault()
window.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files.length)loadPhoto(e.dataTransfer.files[0])}
window.onpaste=e=>{if(e.clipboardData.files.length)loadPhoto(e.clipboardData.files[0])}
$('compare').onclick=()=>{original=!original;render()}
$('reset').onclick=()=>select(active,true)
$('mark').onchange=$('ink').oninput=schedule
view.onpointerdown=e=>{view.setPointerCapture(e.pointerId);move(e,true)}
view.onpointermove=e=>{if(view.hasPointerCapture(e.pointerId))move(e)}
function move(e,start=false){
  if(original)return
  const b=view.getBoundingClientRect(),clamp=v=>Math.max(0,Math.min(1,v))
  const u=clamp((e.clientX-b.left)/b.width),v=clamp((e.clientY-b.top)/b.height)
  if(effects[active].lut && mode!==3){
    if(mode===0){hx=u;hy=v}
    else{
      if(start)strokes.push({mode,width:+brush.value,points:[]})
      strokes.at(-1)?.points.push([u,v])
    }
    schedule()
  }else if($('mark').checked){x=u;y=v;paint()}
}
$('save').onclick=()=>{
  if(!photo)return
  original=false;render()
  try{
    const c=document.createElement('canvas')
    filter(c,Infinity,effects[active],inputs.map(el=>+el.value))
    overlay(c)
    const a=document.createElement('a')
    a.download=effects[active].name+'.png'
    c.toBlob(blob=>{
      if(!blob)return alert('더 작은 사진으로 다시 시도하세요.')
      a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    })
  }catch{alert('더 작은 사진으로 다시 시도하세요.')}
}
select(0)
loadPhoto()


