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
function select(i){
  active=i;original=false
  const f=effects[i]
  x=.5;y=.51
  $('mark').checked=!!f.cross
  $('ink').value='#21ff9c'
  ;[...inputs,size,angle].forEach((el,k)=>{
    el.value=[...f.values,45,-6][k]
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
  const frame=ctx.getImageData(0,0,w,h), d=frame.data
  const gain=2**((ev-25)/27), slope=1+contrast*.023
  for(let i=0;i<d.length;i+=4){
    let l=(d[i]*.24+d[i+1]*.67+d[i+2]*.09)/255
    let t=Math.max(0,Math.min(1,(l*gain-.24)*slope+.24))
    for(let c=0;c<3;c++)d[i+c]=f.low[c]+(f.high[c]-f.low[c])*t
  }
  ctx.putImageData(frame,0,0)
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
  if(!$('mark').checked||original)return
  const ctx=canvas.getContext('2d'),s=Math.min(canvas.width,canvas.height),r=s*size.value/200
  ctx.save()
  ctx.translate(x*canvas.width,y*canvas.height)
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
  $('options').hidden=!$('mark').checked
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
    photo=img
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
$('reset').onclick=()=>select(active)
$('mark').onchange=$('ink').oninput=schedule
view.onpointerdown=e=>{view.setPointerCapture(e.pointerId);move(e)}
view.onpointermove=e=>{if(view.hasPointerCapture(e.pointerId))move(e)}
function move(e){
  if(original||!$('mark').checked)return
  const b=view.getBoundingClientRect(),clamp=v=>Math.max(0,Math.min(1,v))
  x=clamp((e.clientX-b.left)/b.width);y=clamp((e.clientY-b.top)/b.height);paint()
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

