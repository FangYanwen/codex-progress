'use strict'
// Optional source-archive exporter, separate from npm run build. Current panels
// import the five room layers only. Historical rigs are never used for playback.
// Usage: node scripts/prepare-office.cjs [path-to-stage]
const fs = require('node:fs')
const path = require('node:path')
const { deflateSync } = require('node:zlib')
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const sharp = require('sharp')
const stage = path.resolve(process.argv[2] || path.join(__dirname, '../docs/office-preview/stage'))
const art = path.join(stage, 'art')
const out = path.resolve(__dirname, '../src/panel/pets/art/office')
const { outline } = require(path.join(stage, 'studio/anatomy.cjs'))
// The authoring archive has six actors. Its slots are independent of picker order.
const sources = [['deepseek',0],['gpt',1],['gemini',3]]
fs.mkdirSync(out, {recursive:true})

// Compress the *offsets*, not rendered in-between frames. The 121 × 121
// samples per adjacent angle retain the fitted contour even along wispy hair.
// The stored precision is 1/16 of a source pixel; prediction restarts per pair.
function packMesh(){
  const input = fs.readFileSync(path.join(art,'turns.mesh'))
  const n = input.readUInt16LE(4), pitch = 4*(n+1), stride = pitch*(n+1)+16
  if(input.toString('ascii',0,4)!=='CPM1'||n!==120||input.readUInt16LE(6)!==48||input.length!==8+48*stride)
    throw Error('Unexpected source mesh')
  for(const [name,i] of sources){
    const bytes=[]
    for(let k=0;k<8;k++)for(let y=0;y<=n;y++)for(let x=0;x<=n;x++)for(const d of [0,2]){
      const j=8+(i*8+k)*stride+y*pitch+x*4+d
      const read=j2=>Math.round(input.readInt16LE(j2)/8)
      const pred=(x?read(j-4):0)+(y?read(j-pitch):0)-(x&&y?read(j-4-pitch):0)
      const delta=read(j)-pred
      let v=delta<0?-delta*2-1:delta*2
      while(v>=128){bytes.push((v&127)+128);v>>=7}
      bytes.push(v)
    }
    fs.writeFileSync(path.join(out,name+'.bin'),deflateSync(Uint8Array.from(bytes),{level:9}))
  }
}

async function prepare(){
  packMesh()
  for(const [name,i] of sources){
    const num='0'+(i+1)
    await sharp(path.join(art,num+'.png')).resize(180,180).webp({quality:94,effort:6}).toFile(path.join(out,name+'.webp'))
    await Promise.all(Array.from({length:8},async(_,d)=>{
      const file=path.join(art,'turns',num+'-'+String(d*45).padStart(3,'0')+'.png')
      const {data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
      if(info.width!==480||info.height!==480||info.channels!==4)throw Error('Unexpected frame '+file)
      // Reuse the approved renderer's connectivity mask. Keep all white
      // clothing and eye highlights. Neither UV scale nor handedness changes.
      const mask=outline(data,i)
      for(let k=0;k<mask.length;k++)data[4*k+3]=mask[k]
      await sharp(data,{raw:{width:480,height:480,channels:4}}).webp({
        quality:94,alphaQuality:100,smartSubsample:true,effort:6,
      }).toFile(path.join(out,name+d+'.webp'))
    }))
    console.log(name)
  }
  // Bake the preview's existing parallax planes. No film, UI or characters.
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage()
    await page.goto(pathToFileURL(path.join(stage,'index.html')).href+'?offline')
    await page.waitForFunction(()=>window.ready||window.launchError)
    for(const key of ['day','night','oak','blue','leaf']){
      const bytes=await page.evaluate(id=>{
        if(window.launchError)throw Error(window.launchError)
        return setCache.get(id).toDataURL().split(',')[1]
      },key)
      await sharp(Buffer.from(bytes,'base64')).resize(key==='leaf'?1260:1512)
        .webp({quality:89,alphaQuality:93,effort:6}).toFile(path.join(out,key+'.webp'))
    }
  }finally{await browser.close()}
}
prepare().catch(e=>{console.error(e);process.exitCode=1})
