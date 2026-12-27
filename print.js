const printDefaults={pitch:11,rotation:27,inkShift:17,printLight:58,printContrast:63,softBlur:33,monoContrast:50}
const printFields=[
  ['pitch','망점 간격',36,4],['rotation','망점 각도',90,0],
  ['inkShift','색 어긋남',100,0],['printLight','밝기',100,0],['printContrast','대비',100,0],
  ['softBlur','흐림 강도',100,0],['monoContrast','흑백 대비',100,0]
]
const printInputs={}
function initPrint(){
  for(const [key,label,max,min] of printFields){
    const el=printInputs[key]=slider('printPanel',label,max,min)
    setRange(el,printDefaults[key])
  }
}
function printUI(panel,controls,mode,reset=false){
  $(panel).hidden=!['press','mono'].includes(mode)
  for(const key of Object.keys(printDefaults)){
    const el=controls[key]
    el.parentNode.hidden=(mode==='mono')!==['softBlur','monoContrast'].includes(key)
    if(reset)setRange(el,printDefaults[key])
  }
}
function printSettings(){
  return Object.fromEntries(Object.entries(printInputs).map(([key,el])=>[key,+el.value]))
}
function renderPrint(ctx,mode,opt,side,ox=0,oy=0){
  const {width:w,height:h}=ctx.canvas
  if(mode==='mono'){
    if(opt.softBlur)blurCopy(ctx,side*opt.softBlur*.00017)
    const frame=ctx.getImageData(0,0,w,h),d=frame.data
    for(let i=0;i<d.length;i+=4){
      const y=d[i]*.24+d[i+1]*.67+d[i+2]*.09
      d[i]=d[i+1]=d[i+2]=128+(y-128)*(.3+opt.monoContrast*.014)
    }
    ctx.putImageData(frame,0,0)
    return
  }
  // Fixed screen coordinates keep the printed dots aligned across separate windows.
  const pitch=Math.max(3,side*opt.pitch/1000),angle=opt.rotation*Math.PI/180
  const c=Math.cos(angle)/pitch,s=Math.sin(angle)/pitch
  const shift=opt.inkShift*.004,contrast=.75+opt.printContrast*.018
  const frame=ctx.getImageData(0,0,w,h),d=frame.data
  function screen(u,v,t){
    const x=u-Math.round(u),y=v-Math.round(v)
    const distance=Math.sqrt(x*x+y*y)
    const edge=t<.5?Math.sqrt((.5-Math.abs(x))**2+(.5-Math.abs(y))**2)-Math.sqrt(Math.max(0,t)/Math.PI):
      Math.sqrt(Math.max(0,1-t)/Math.PI)-distance
    return Math.min(1,Math.max(0,.5-edge*pitch*.86))
  }
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
    const u=(x+ox)*c+(y+oy)*s,v=(y+oy)*c-(x+ox)*s
    const l=(d[i]*.24+d[i+1]*.67+d[i+2]*.09)/255
    const tone=(l-.42)*contrast+.5+(opt.printLight-50)*.012
    for(let k=0;k<3;k++){
      const offset=(1-k)*shift
      const t=Math.min(.96,tone+(d[i+k]/255-l)*1.15+offset*.8)
      d[i+k]=255*screen(u+offset,v+offset*.62,t)
    }
  }
  ctx.putImageData(frame,0,0)
}
