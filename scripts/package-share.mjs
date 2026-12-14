import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { crc32, deflateRawSync } from 'node:zlib'
import runtime from './share/runtime.cjs'

const dir = dirname(fileURLToPath(import.meta.url))
const root = resolve(dir,'..')
const release = join(root,'releases')
const {files,marketFile,pluginDir} = runtime
const version = JSON.parse(readFileSync(join(root,pluginDir,'plugin.json'),'utf8')).version
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('插件版本号不合法')
mkdirSync(release,{recursive:true})

// Write a small deterministic, single-disk ZIP32. Set Unix file attributes even on Windows
// so Archive Utility on macOS can restore executable .command launchers.
function pack(entries) {
  const chunks = [], index = []
  let offset = 0
  for (const [name, data, executable] of entries) {
    const utf = Buffer.from(name)
    const body = deflateRawSync(data,{level:9})
    const head = Buffer.alloc(30)
    head.writeUInt32LE(0x04034b50)
    head.writeUInt16LE(20,4)
    head.writeUInt16LE(0x0800,6)
    head.writeUInt16LE(8,8)
    head.writeUInt16LE(0x21,12)
    head.writeUInt32LE(crc32(data),14)
    head.writeUInt32LE(body.length,18)
    head.writeUInt32LE(data.length,22)
    head.writeUInt16LE(utf.length,26)
    const record = Buffer.alloc(46)
    record.writeUInt32LE(0x02014b50)
    record.writeUInt16LE(0x0314,4)
    head.copy(record,6,4,30)
    record.writeUInt32LE((executable ? 0o100755 : 0o100644)*65536,38)
    record.writeUInt32LE(offset,42)
    index.push(record,utf)
    chunks.push(head,utf,body)
    offset += head.length + utf.length + body.length
  }
  const directory = Buffer.concat(index)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(entries.length,8)
  end.writeUInt16LE(entries.length,10)
  end.writeUInt32LE(directory.length,12)
  end.writeUInt32LE(offset,16)
  return Buffer.concat([...chunks,directory,end])
}

const common = [marketFile,'THIRD_PARTY_NOTICES.txt',...files.map(file=>pluginDir+'/'+file)].map(file=>[file,readFileSync(join(root,file))])
const sums = []
for (const [platform, ext] of [['windows','cmd'],['macos','command']]) {
  const name = 'codex-progress-'+version+'-'+platform
  const entries = common.map(([file,data])=>[name+'/'+file,data,false])
  for (const file of ['setup.cjs','runtime.cjs','README.txt','install.'+ext,'uninstall.'+ext]) {
    const source = readFileSync(join(dir,'share',file),'utf8').replace(/\r\n?/g,'\n')
    const data = Buffer.from(file.endsWith('.cmd') ? source.replace(/\n/g,'\r\n') : source)
    entries.push([name+'/'+file,data,file.endsWith('.command')])
  }
  const zip = pack(entries)
  writeFileSync(join(release,name+'.zip'),zip)
  sums.push(createHash('sha256').update(zip).digest('hex')+'  '+name+'.zip')
  console.log(name+'.zip',entries.length+' files',zip.length+' bytes',createHash('sha256').update(zip).digest('hex'))
}

writeFileSync(join(release,'SHA256SUMS.txt'),sums.join('\n')+'\n')
