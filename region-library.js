const regionGroups={
 '기본':['source','gray','negative','invert','mono','grain'],
 '필름':['fx0','fx1','fx2','fx3','fx4'],
 '열화상':['fx6','fx7','fx8','fx9'],
 '인쇄':['press','fx5','scan','edge'],
 '왜곡':['mosaic','motion','glass','lens','glitch','fringe'],
 '색상':['tone','duotone','solarize','grade']
}
const specialFields={
 mosaic:[['block','픽셀 크기',40,1,100]],
 motion:[['distance','흐림 거리',45],['direction','방향 °',25,0,180]],
 glass:[['bend','굴절 강도',54],['ridges','유리 골 수',12,2,50]],
 lens:[['magnify','배율 (%)',185,100,450],['curve','가장자리 굴곡',55]],
 glitch:[['shift','밀림',52],['bands','띠 개수',25,3,90]],
 scan:[['lines','선 간격',28,1,100],['shade','선 농도',60]],
 edge:[['detail','윤곽 강도',54],['cut','노이즈 제거',16]],
 fringe:[['fringing','색 분리',55]],
 solarize:[['level','반전 기준',56]],
 grade:[['exposure','노출',0,-100,100],['contrast','대비',15,-100,100],['sat','채도',120,0,200],['warm','색온도',0,-100,100]]
}
let regionGraphics,thumbFrame
function initRegionLibrary(){
 const menu=$('regionMode')
 const names=Object.fromEntries([...menu.options].map(o=>[o.value,o.text]))
 Object.assign(names,{mosaic:'모자이크',motion:'방향 블러',glass:'유리 굴절',lens:'확대경',glitch:'글리치',scan:'스캔라인',edge:'윤곽선 추출',fringe:'색수차',solarize:'솔라리제이션',grade:'색상 보정'})
 menu.replaceChildren()
 for(const [group,modes] of Object.entries(regionGroups)){
  const options=document.createElement('optgroup');options.label=group
  for(const m of modes)options.append(new Option(names[m]||effects[+m.slice(2)].name,m))
  menu.append(options)
  const btn=document.createElement('button');btn.textContent=group
  btn.onclick=()=>showRegionGroup(group)
  $('regionGroups').append(btn)
 }
 $('regionSource').onchange=e=>{saveBoxes();boxes[boxIndex].basis=e.target.value;boxUI()}
 regionGraphics=makeGraphicEditor('part',$('partControls'),()=>boxes[boxIndex])
 const samples=document.createElement('div')
 samples.id='partSamples'
 $('partgraphics').querySelector('p').after(samples)
 $('partgraphics').ontoggle=()=>graphicSamples()
 $('regionOptions').addEventListener('change',()=>requestAnimationFrame(graphicSamples))
 $('partgraphics').addEventListener('click',e=>{if(e.target.closest('button'))requestAnimationFrame(graphicSamples)})
 for(const type of ['pointerdown','keydown'])$('regionOptions').addEventListener(type,e=>{
  if(e.target.closest('#partControls,#partgraphics')&&e.target.matches('input'))saveBoxes()
 },true)
}
function sampleCrop(src,b){
 const c=makeLayer(164,112),ctx=c.getContext('2d')
 const w=Math.max(1,b.w*src.width),h=Math.max(1,b.h*src.height)
 const scale=Math.max(c.width/w,c.height/h)*b.zoom/100
 ctx.drawImage(src,(b.x+b.w/2)*src.width-c.width/(2*scale),(b.y+b.h/2)*src.height-c.height/(2*scale),c.width/scale,c.height/scale,0,0,c.width,c.height)
 return c
}
function graphicSamples(){
 const b=boxes[boxIndex]
 if(!b||!photo||editing!=='region'||!$('partgraphics').open)return
 const patch=sampleCrop(regionInput(b,base.width,base.height,true),b)
 regionFilter(patch.getContext('2d'),b,210)
 $('partSamples').replaceChildren(...Object.entries(graphicNames).map(([kind,name])=>{
  const btn=document.createElement('button'),c=makeLayer(164,112)
  c.getContext('2d').drawImage(patch,0,0)
  applyGraphics(c,[graphicDefaults(kind)])
  btn.append(c,'＋ '+name)
  btn.onclick=()=>{$('partgraphicType').value=kind;$('partgAdd').click()}
  return btn
 }))
}
function syncRegionLibrary(b){
 if(!b)return
 $('regionSource').value=b.basis||'raw'
 $('basisNote').textContent=b.basis==='below'?'사진·콜라주·스티커 위에 적용합니다. 먼저 만든 합성 영역도 포함합니다.':b.basis==='effect'?'배경에 적용한 전체 효과를 포함합니다.':'배경 효과를 적용하기 전 사진에서 가져옵니다.'
 $('regionMode').querySelector('[value=source]').text=b.basis&&b.basis!=='raw'?'기준 이미지 그대로':'원본 선명도 · 색 유지'
 const group=Object.keys(regionGroups).find(k=>regionGroups[k].includes(b.mode))
 showRegionGroup(group)
 const film=b.mode.startsWith('fx')
 $('partDetails').hidden=!film
 if(film){
  b.fx=+b.mode.slice(2)
  pictureControls(b,'part')
 }
 $('specialFields').replaceChildren()
 for(const [key,label,initial,min=0,max=100] of specialFields[b.mode]||[]){
  const el=slider('specialFields',label,max,min)
  setRange(el,b.params?.[key]??initial)
  el.oninput=()=>{
   b.params??={};b.params[key]=+el.value;setRange(el,el.value);repaintBoxes()
  }
 }
 regionGraphics()
}
function showRegionGroup(group){
 for(const btn of $('regionGroups').children)btn.setAttribute('aria-pressed',btn.textContent===group)
 cancelAnimationFrame(thumbFrame)
 thumbFrame=requestAnimationFrame(()=>{
  const b=boxes[boxIndex]
  if(!b||!photo||!group||editing!=='region')return
  const src=regionInput(b,base.width,base.height,true)
  const previews=regionGroups[group].map(mode=>{
   const btn=document.createElement('button'),c=sampleCrop(src,b),ctx=c.getContext('2d')
   const sample={...b,mode,stack:[],fx:mode.startsWith('fx')?+mode.slice(2):-1}
   regionFilter(ctx,sample,210)
   const label=$('regionMode').querySelector('[value="'+mode+'"]').text
   btn.append(c,mode==='source'?'그대로':label)
   btn.title=label;btn.setAttribute('aria-pressed',mode===b.mode)
   btn.onclick=()=>{$('regionMode').value=mode;$('regionMode').oninput()}
   return btn
  })
  $('regionThumbs').replaceChildren(...previews)
  graphicSamples()
 })
}
function regionInput(b,w,h,preview){
 if(!b.basis||b.basis==='raw')return photo
 if(preview&&b.basis==='effect'&&$('backgroundMode').value==='effect'&&(!board||board.clear))return base
 const c=makeLayer(w,h)
 if(b.basis!=='below'||!$('hideBG').checked){
  if(preview)c.getContext('2d').drawImage(base,0,0,w,h)
  else{filter(c,Infinity,effects[active],inputs.map(el=>+el.value));applyGraphics(c)}
 }
 if(b.basis==='below')drawVisible(c,b)
 else{drawRegions(c,[]);fillBoard(c)}
 return c
}
function regionFilter(ctx,b,s,x=0,y=0){
 const c=ctx.canvas,m=b.mode
 const film=m.startsWith('fx'),special=Object.hasOwn(specialFields,m)
 mapColors(ctx,film||special?'source':m,b)
 if(film){
  const f=effects[+m.slice(2)],cfg=b.adjustments?.[+m.slice(2)]||pictureDefaults(f)
  const tmp=document.createElement('canvas')
  filter(tmp,Infinity,f,cfg.values,false,c,cfg)
  ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(tmp,0,0)
 }else if(special)specialRegion(ctx,b)
 else if(m==='press'||m==='mono')renderPrint(ctx,m,b,s,x,y)
 else if(m==='grain')grainBlur(ctx,b,s)
 if(b.stack?.length)applyGraphics(c,b.stack)
}
function specialRegion(ctx,b){
 const mode=b.mode,{width:w,height:h}=ctx.canvas,s=Math.min(w,h)
 const p=Object.fromEntries(specialFields[mode].map(([k,,v])=>[k,b.params?.[k]??v]))
 const frame=ctx.getImageData(0,0,w,h),out=frame.data,src=out.slice()
 const at=(x,y)=>4*(Math.max(0,Math.min(h-1,Math.round(y)))*w+Math.max(0,Math.min(w-1,Math.round(x))))
 const lum=i=>.24*src[i]+.67*src[i+1]+.09*src[i+2]
 const block=Math.max(2,Math.round(s*p.block/1000)),step=Math.max(2,Math.round(s*p.lines/1000))
 const angle=p.direction*Math.PI/180,dx=Math.cos(angle)*s*p.distance/1000,dy=Math.sin(angle)*s*p.distance/1000
 const gain=2**(p.exposure/50),slope=2**(p.contrast/65)
 for(let y=0,i=0;y<h;y++){
  const row=Math.floor(y*p.bands/h)
  const rand=Math.sin(row*43.21+9)*12941.23
  const shift=Math.abs(rand%1)>.58?Math.round(rand%1*w*p.shift*.002):0
  for(let x=0;x<w;x++,i+=4){
   const u=(x+.5)/w-.5,v=(y+.5)/h-.5
   let j=i
   switch(mode){
    case 'mosaic':j=at((Math.floor(x/block)+.5)*block,(Math.floor(y/block)+.5)*block);break
    case 'glass':j=at(x+Math.sin(u*p.ridges*6.283)*s*p.bend*.00075,y+Math.cos(u*p.ridges*6.283)*s*p.bend*.0002);break
    case 'lens':{
     const r=Math.min(1,4*(u*u+v*v)),z=1+(p.magnify/100-1)*(1-r*p.curve/100)
     j=at((.5+u/z)*w-.5,(.5+v/z)*h-.5);break
    }
    case 'glitch':j=at((x+shift+w)%w,y);break
    case 'motion':{
     let red=0,green=0,blue=0,alpha=0
     for(let n=-10;n<=10;n++){
      const t=at(x+dx*n/10,y+dy*n/10),a=src[t+3]
      red+=src[t]*a;green+=src[t+1]*a;blue+=src[t+2]*a;alpha+=a
     }
     out[i]=red/(alpha||1);out[i+1]=green/(alpha||1);out[i+2]=blue/(alpha||1);out[i+3]=alpha/21;continue
    }
    case 'edge':{
     const d=Math.hypot(lum(at(x+1,y))-lum(at(x-1,y)),lum(at(x,y+1))-lum(at(x,y-1)))
     out[i]=out[i+1]=out[i+2]=(d-p.cut)*(1+p.detail*.1);continue
    }
    case 'fringe':{
     const k=p.fringing*.001*(u*u+v*v)*Math.max(1,160/s)
     out[i]=src[at(x+u*w*k,y+v*h*k)];out[i+2]=src[at(x-u*w*k,y-v*h*k)+2];continue
    }
    case 'grade':{
     const l=lum(i)
     for(let k=0;k<3;k++)out[i+k]=((l+(src[i+k]-l)*p.sat/100)*gain-128)*slope+128+(1-k)*p.warm*.8
     continue
    }
    case 'scan':if(y%step<step*.4)for(let k=0;k<3;k++)out[i+k]*=1-p.shade/100;continue
    case 'solarize':for(let k=0;k<3;k++)if(src[i+k]>p.level*2.55)out[i+k]=255-src[i+k];continue
   }
   for(let k=0;k<4;k++)out[i+k]=src[j+k]
   if(mode==='glitch'&&shift)out[i]=src[at(x+shift*1.2,y)]
  }
 }
 ctx.putImageData(frame,0,0)
}
