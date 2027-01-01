let noticeTimer
function notifyES(msg){
  $('noticeES').textContent=msg;$('noticeES').hidden=false
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('noticeES').hidden=true,3500)
}
function pngBlob(c){
  return new Promise((ok,fail)=>c.toBlob(b=>b?ok(b):fail(Error('PNG 생성 실패')),'image/png'))
}
function downloadES(blob,name){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob);link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function trimAsset(canvas){
  const w=canvas.width,h=canvas.height,g=canvas.getContext('2d')
  let left=w,right=-1,top=h,bottom=-1
  for(let y=0;y<h;y+=256){
    const data=g.getImageData(0,y,w,Math.min(h-y,256)).data
    for(let i=3;i<data.length;i+=4)if(data[i]){
      const n=i>>2,x=n%w,row=y+Math.floor(n/w)
      if(x<left)left=x;if(x>right)right=x
      if(row<top)top=row;if(row>bottom)bottom=row
    }
  }
  if(right<0)throw Error('표시할 픽셀이 없습니다. 영역을 칠하거나 위치를 확인하세요.')
  const result=makeLayer(right-left+1,bottom-top+1)
  result.getContext('2d').drawImage(canvas,-left,-top)
  return result
}
function composeAsset(kind,item,crop=false){
  const was=original
  original=false
  try{
    const c=makeLayer(photo.naturalWidth,photo.naturalHeight)
    if(kind==='photo')drawPicture(c,item||board.items[photoIndex])
    else if(kind==='paper')drawPaper(c,[item||piece])
    else if(kind==='sticker')overlay(c,[item||current])
    else if(kind==='region')drawRegions(c,[item||boxes[boxIndex]],true)
    else{
      const hidden=$('hideBG').checked
      if(!hidden||kind!=='full'){
        filter(c,Infinity,effects[active],inputs.map(el=>+el.value))
        if(kind==='graphic')applyGraphics(c,[item])
        else if(kind!=='effect')applyGraphics(c)
      }
      if(kind==='background'){drawRegions(c,[]);fillBoard(c)}
      if(kind==='full')drawVisible(c)
    }
    return crop?trimAsset(c):c
  }finally{original=was}
}
function selectedAssets(){
  return [['background','배경 사진',photo],['photo','추가 사진',photoIndex?board?.items[photoIndex]:null],['paper','종이 조각',piece],['sticker','스티커',current],['region','부분 효과',boxes[boxIndex]]].filter(a=>a[2])
}
function assetPreview(){
  const key=$('assetKind').value
  $('assetView').replaceChildren()
  try{
    const c=composeAsset(key,null,$('assetSize').value==='crop')
    $('assetView').append(c)
    $('assetInfo').textContent=c.width+' × '+c.height+' px · 체크무늬는 저장되지 않습니다.'
  }catch(e){$('assetInfo').textContent=e.message}
  for(const id of ['assetCopy','assetSave','assetForma'])$(id).disabled=!$('assetView').firstChild
  $('assetForma').hidden=key==='full'
}
function initStudio(){
  for(const b of document.querySelectorAll('.studio .close'))b.onclick=()=>{b.closest('dialog').close()}
  initVisibility()
  $('assetBtn').onclick=()=>{
    if(!photo)return
    const choices=selectedAssets().map(([k,label])=>new Option(k==='background'?'배경만 · 효과 포함':'선택한 '+label,k))
    $('assetKind').replaceChildren(...choices,new Option('전체 편집본 · 보이는 항목','full'))
    const key=editing==='photo'?(photoIndex?'photo':'background'):editing===true?'sticker':editing==='region'?'region':editing==='paper'?'paper':'full'
    $('assetKind').value=choices.some(o=>o.value===key)?key:'full'
    $('assetDialog').showModal();assetPreview()
  }
  $('assetKind').onchange=$('assetSize').onchange=assetPreview
  $('assetDialog').onclose=()=>$('assetView').replaceChildren()
  $('assetSave').onclick=async()=>downloadES(await pngBlob($('assetView').firstChild),$('assetKind').value+'.png')
  $('assetCopy').onclick=async()=>{
    try{
      await navigator.clipboard.write([new ClipboardItem({'image/png':pngBlob($('assetView').firstChild)})])
      $('assetInfo').textContent='투명 PNG를 복사했습니다.'
    }catch{$('assetInfo').textContent='클립보드 권한을 확인하거나 PNG로 저장하세요.'}
  }
  $('assetForma').onclick=()=>{
    const key=$('assetKind').value
    $('assetDialog').close();$('toForma').click()
    if($('formaDialog').open)$('formaDialog').querySelector('[data-send="'+key+'"]').click()
  }
}
async function buildDelivery(task){
  const kind=task.mode
  const one=selectedAssets().find(([key])=>key===kind)
  if(one){
    task.label=one[1]
    task.blob=await pngBlob(composeAsset(kind,one[2]))
  }else if(kind==='batch'){
    const items=[]
    const append=async(name,canvas,blend)=>{items.push({name,blob:await pngBlob(canvas),blend});canvas.width=0}
    if(!$('hideBG').checked){
      const bg=composeAsset('effect')
      drawRegions(bg,[]);fillBoard(bg)
      await append(effects[active].name,bg)
      for(const [i,fx] of graphics.entries()){
        const c=composeAsset('effect')
        applyGraphics(c,graphics.slice(0,i+1));drawRegions(c,[]);fillBoard(c)
        await append(graphicNames[fx.kind],c)
      }
    }
    for(const [i,b] of boxes.entries())if(isShown(b)&&b.basis!=="below")await append('부분 효과 '+(i+1),composeAsset('region',b))
    for(const [i,p] of (board?.items.slice(1)||[]).entries()){
      if(!isShown(p))continue
      const c=makeLayer(board.w,board.h);drawPicture(c,p);await append('사진 '+(i+1),c)
    }
    for(const p of pieces.filter(isShown))await append(paperTypes[p.type][0]+' '+p.id,composeAsset('paper',p),p.blend)
    for(const l of layers.filter(isShown))await append(l.name+' '+l.id,composeAsset('sticker',l))
    for(const [i,b] of boxes.entries())if(isShown(b)&&b.basis==='below')await append('부분 효과 '+(i+1),composeAsset('region',b))
    if(!items.length)throw Error('전송할 레이어가 없습니다.')
    task.batch=items
    task.blob=task.batch[0].blob
  }else{
    task.project=packProject()
    task.blob=await pngBlob(resultCanvas())
  }
}

let priorVisibility=null,visibilityRows=[]
const isShown=item=>!item?.hiddenLayer
function drawVisible(c,stopBefore=null){
  const hidden=$('hideBG').checked
  drawRegions(c,boxes.filter(b=>isShown(b)&&b.basis!=="below"),hidden)
  if(!hidden)fillBoard(c)
  drawPhotos(c)
  drawPaper(c,pieces.filter(isShown))
  overlay(c,layers.filter(isShown))
  for(const b of boxes){
    if(b===stopBefore)break
    if(isShown(b)&&b.basis==="below")drawRegions(c,[b],true,true)
  }
}
function layerRows(){
  return [
    ...boxes.map((b,i)=>[b,'부분 효과 '+(i+1)]).filter(([b])=>b.basis==='below').reverse(),
    ...layers.map(l=>[l,layerName(l)]).reverse(),
    ...pieces.map(p=>[p,paperTypes[p.type][0]+' · '+p.id]).reverse(),
    ...(board?.items.slice(1)||[]).map((p,i)=>[p,'사진 '+(i+1)]).reverse(),
    ...boxes.map((b,i)=>[b,'부분 효과 '+(i+1)]).filter(([b])=>b.basis!=='below').reverse(),
    [null,'배경 사진']
  ]
}
function layerVisible(item){return item?isShown(item):!$('hideBG').checked}
function showLayer(item,on){
  if(!item)$('hideBG').checked=!on
  else if(on)delete item.hiddenLayer
  else item.hiddenLayer=true
}
function syncVisibility(){
  const rows=layerRows()
  const count=rows.filter(([item])=>layerVisible(item)).length
  $('visibilityTitle').textContent='레이어 보기 · '+count+' / '+rows.length
  $('restoreView').disabled=!priorVisibility
  if(rows.length!==visibilityRows.length||rows.some(([item,name],i)=>item!==visibilityRows[i][0]||name!==visibilityRows[i][1])){
    visibilityRows=rows
    $('visibilityRows').replaceChildren(...rows.map(([item,name])=>{
      const row=document.createElement('div'),label=document.createElement('label')
      const check=document.createElement('input'),text=document.createElement('span'),solo=document.createElement('button')
      check.type='checkbox';text.textContent=name;text.title=name
      check.onchange=()=>{showLayer(item,check.checked);refresh()}
      solo.textContent='단독 보기';solo.setAttribute('aria-label',name+' 단독 보기')
      solo.onclick=()=>{
        if(!priorVisibility)priorVisibility=new Map(rows.map(([p])=>[p,layerVisible(p)]))
        for(const [p] of rows)showLayer(p,p===item)
        refresh()
      }
      label.append(check,text);row.append(label,solo)
      return row
    }))
  }
  rows.forEach(([item],i)=>{
    const row=$('visibilityRows').children[i],on=layerVisible(item)
    row.querySelector('input').checked=on
    row.querySelector('button').setAttribute('aria-pressed',count===1&&on)
  })
}
function initVisibility(){
  $('hideBG').onchange=refresh
  $('showEvery').onclick=()=>{
    for(const [p] of layerRows())showLayer(p,true)
    priorVisibility=null;refresh()
  }
  $('restoreView').onclick=()=>{
    for(const [p] of layerRows())if(priorVisibility?.has(p))showLayer(p,priorVisibility.get(p))
    priorVisibility=null;refresh()
  }
}
