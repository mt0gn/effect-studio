const grainDefaults={blur:42,noise:64,grainSize:23,saturation:94,contrast:112,bloom:16}
const grainFields=[
  ['blur','블러 강도',100],['noise','입자 강도',100],['grainSize','입자 크기',100],
  ['saturation','채도',200],['contrast','대비',200],['bloom','빛 번짐',100]
]
const grainInputs={}
function initGrain(){
  for(const [key,label,max] of grainFields){
    const el=grainInputs[key]=slider('grainSettings',label,max)
    setRange(el,grainDefaults[key])
  }
  $('focusLink').onclick=()=>tab('region')
}
function currentGrain(){
  return Object.fromEntries(Object.entries(grainInputs).map(([key,el])=>[key,+el.value]))
}
// Extend the edge pixels so Gaussian blur doesn't add a transparent fringe.
function blurCopy(ctx,r){
  const {width:w,height:h}=ctx.canvas,pad=Math.ceil(3*r)
  const src=makeLayer(w+2*pad,h+2*pad),g=src.getContext('2d')
  for(const [sx,sw,x,dw] of [[0,1,0,pad],[0,w,pad,w],[w-1,1,w+pad,pad]]){
    for(const [sy,sh,y,dh] of [[0,1,0,pad],[0,h,pad,h],[h-1,1,h+pad,pad]]){
      g.drawImage(ctx.canvas,sx,sy,sw,sh,x,y,dw,dh)
    }
  }
  ctx.save()
  ctx.filter='blur('+r+'px)'
  ctx.globalCompositeOperation='copy'
  ctx.drawImage(src,-pad,-pad)
  ctx.restore()
}
function grainBlur(ctx,settings,shortSide){
  const {width:w,height:h}=ctx.canvas
  const {blur,noise,grainSize,saturation,contrast,bloom}=settings
  if(blur)blurCopy(ctx,shortSide*blur*.00021)
  if(bloom){
    ctx.save()
    ctx.filter='blur('+shortSide*.015+'px)'
    ctx.globalAlpha=bloom*.006
    ctx.globalCompositeOperation='screen'
    ctx.drawImage(ctx.canvas,0,0)
    ctx.restore()
  }
  const frame=ctx.getImageData(0,0,w,h),d=frame.data
  const pitch=Math.max(1,shortSide*(.00065+grainSize*.000051))
  const cols=Math.ceil(w/pitch)+1
  let seed=10437
  const row=()=>Float32Array.from({length:cols},()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return (seed/4294967296-.5)*noise*1.62
  })
  let top=row(),bottom=row(),prev=0
  for(let y=0,i=0;y<h;y++){
    const v=y/pitch,j=Math.floor(v),fy=v-j
    if(j!==prev){top=bottom;bottom=row();prev=j}
    for(let x=0;x<w;x++,i+=4){
      const u=x/pitch,k=Math.floor(u),fx=u-k
      const n=(top[k]*(1-fx)+top[k+1]*fx)*(1-fy)+(bottom[k]*(1-fx)+bottom[k+1]*fx)*fy
      const l=d[i]*.24+d[i+1]*.67+d[i+2]*.09
      for(let c=0;c<3;c++)d[i+c]=128+(l+(d[i+c]-l)*saturation/100-128)*contrast/100+n
    }
  }
  ctx.putImageData(frame,0,0)
}
function featherPatch(p,b){
  const {width:w,height:h}=p.canvas
  const edge=Math.min(w,h)*b.feather*.005
  const frame=p.getImageData(0,0,w,h),d=frame.data
  for(let y=0,i=3;y<h;y++)for(let x=0;x<w;x++,i+=4){
    const distance=b.circle?(1-Math.hypot((x+.5)*2/w-1,(y+.5)*2/h-1))*Math.min(w,h)/2:
      Math.min(x+.5,y+.5,w-x-.5,h-y-.5)
    const t=unit(distance/edge)
    d[i]*=t*t*(3-2*t)
  }
  p.putImageData(frame,0,0)
}
function brushOutline(g,mask,b){
  const {width:w,height:h}=mask,r=Math.min(w,h)*b.weight/1000
  const outline=makeLayer(w,h),p=outline.getContext('2d')
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    p.drawImage(mask,r*Math.cos(a),r*Math.sin(a))
  }
  p.globalCompositeOperation='destination-out'
  p.drawImage(mask,0,0)
  p.globalCompositeOperation='source-in'
  p.fillStyle=b.lineColor;p.fillRect(0,0,w,h)
  g.drawImage(outline,0,0)
}
