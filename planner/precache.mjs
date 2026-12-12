import {createHash} from 'node:crypto'
import {readFileSync, readdirSync, writeFileSync} from 'node:fs'
const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>(f.parentPath+'/'+f.name).slice(4).replaceAll('\\','/')).sort()
const hash=createHash('sha256')
for(const file of files) hash.update(readFileSync('dist'+file))
const worker=readFileSync('worker.js','utf8')
writeFileSync('dist/sw.js', "const version='sg-"+hash.update(worker).digest('hex').slice(0,10)+"', assets="+JSON.stringify(files.map(f=>'.'+f))+";\n"+worker)
