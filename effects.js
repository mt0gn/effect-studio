const effects = [
  {name:'Whiteout', low:[21,26,24], high:[234,241,242], values:[78,72,73,32], cross:true},
  {name:'Negative', low:[242,241,225], high:[20,22,30], values:[26,20,16,42]},
  {name:'Cobalt', low:[5,12,63], high:[114,202,255], values:[38,42,30,48]}
]

const thermalStyles=[
  {name:'Solar',colors:['070438','0a043e','661372','e34713','ff9600','ffda35','fff8ac','fffff5','fffff5'],settings:[30,90,20,7],values:[40,30,9,60],ink:'#09032a'},
  {name:'Spectrum',colors:['243e8e','314894','f34836','ffd829','65ff99','02deff','183ab8','0a105a','02032a','010125'],settings:[30,90,20,7],values:[40,30,6,70],ink:'#ffffff'},
  {name:'Infrared',colors:['020617','102848','28619a','593282','ad3267','e33321','ff801c','ffda32','fff783'],settings:[42,45,77,0],values:[38,14,26,12],ink:'#8cff66'},
  {name:'Aurora',colors:['06042b','152055','10589b','039fbd','36e59d','cdff19','ffb900','ff3421','ec1477','fff586'],settings:[46,57,58,0],values:[31,12,34,15],ink:'#66ff96'}
]
for(const f of thermalStyles){
  const rgb=f.colors.map(hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)))
  f.lut=Array.from({length:1024},(_,i)=>{
    const pos=i/1023*(rgb.length-1),a=Math.min(rgb.length-2,Math.floor(pos))
    return rgb[a].map((v,c)=>v+(rgb[a+1][c]-v)*(pos-a))
  })
}
effects.push(...thermalStyles)

effects.splice(3,0,
  {name:'Night Film',night:true,tint:'#86ff99',values:[33,10,42,92]},
  {name:'Night Glow',night:true,tint:'#31ff28',values:[30,28,69,43]},
  {name:'Halftone',dots:true,values:[28,19,0,16]})
effects.push({name:'Original',raw:true,values:[25,0,0,0]})

effects.splice(effects.length-1,0,{name:'Grain Blur',grain:true,values:[25,0,0,0]})

effects.splice(effects.length-1,0,
  {name:'컬러 망점',print:'press',values:[25,0,0,0]},
  {name:'흑백 블러',print:'mono',values:[25,0,0,0]})
