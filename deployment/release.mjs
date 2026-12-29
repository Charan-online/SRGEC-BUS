import {execFileSync} from 'node:child_process'
import {readdirSync,lstatSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {posix} from 'node:path'
import {verifyBundles} from '../backend/readiness.js'
import assert from 'node:assert/strict'

// Use an explicit allowlist. Never package a working database, .env or local dependencies.
const tripReport = 'docs/reports/SRGEC-BUS-Phase-5.pdf'
const files = new Set([
  '.gitattributes','docs/reports/README.md','docs/reports/SRGEC-BUS-Project-Report.pdf',
  'docs/reports/SRGEC-BUS-Hiring-Review.pdf',
  ...Array.from({length:8},(_,i)=>'docs/reports/SRGEC-BUS-Phase-'+(i+1)+'.pdf'),
  '.gitignore','.dockerignore','.env.example','.github/workflows/check.yml',
  'Dockerfile','README.md','compose.yaml','package.json','package-lock.json',
  'frontend/live.mjs','deployment/Caddyfile','deployment/release.mjs','gps-tracker/README.md','gps-tracker/background.cjs','gps-tracker/srgec-bus.service',
  'backend/package.json','backend/package-lock.json'
])
// Also support unpacked sources with no Git metadata.
const candidates = ['backend','tests','frontend/student-app','frontend/admin-dashboard']
  .flatMap(root=>collect(root))
function collect(folder){
  return readdirSync(folder,{withFileTypes:true}).flatMap(entry=>{
    if(entry.name.startsWith('.') || ['node_modules','dist','coverage'].includes(entry.name)) return []
    const file = folder+'/'+entry.name
    return entry.isDirectory()?collect(file):[file]
  })
}
for(const file of candidates) {
  if (/^backend\/[\w.-]+\.js$/.test(file) || /^tests\/[\w.-]+\.mjs$/.test(file) ||
    /^frontend\/(student-app|admin-dashboard)\/(index\.html|package(-lock)?\.json|(vite|eslint)\.config\.js|(public|src)\/[\w./-]+\.(js|jsx|css|jpeg|png|svg|webp|webmanifest|html))$/.test(file))
    files.add(file)
}
for (const file of files) {
  assert.ok(lstatSync(file).isFile(),file)
  if (!/\.jsx?$/.test(file)) continue
  const text = readFileSync(file,'utf8')
  for(const [,specifier] of text.matchAll(/(?:from\s*|import\s*\(?\s*|require\(\s*)['"](\.[^'"]+)['"]/g)) {
    const relative = posix.join(posix.dirname(file),specifier)
    assert.ok(['','.jsx','.js'].some(ext=>files.has(relative+ext)),file+' missing case-sensitive dependency '+specifier)
  }
}
mkdirSync('dist',{recursive:true})
function archive(name,entries){
  const output = 'dist/'+name+'.tar.gz'
  for (const file of entries) assert.ok(lstatSync(file).isFile(),file)
  execFileSync('tar',['-czf',output,'-T','-'],{input:[...entries].sort().join('\n')+'\n'})
  const hash = createHash('sha256').update(readFileSync(output)).digest('hex')
  writeFileSync(output+'.sha256',hash+'  '+name+'.tar.gz\n')
  console.log(output,entries.size,'files',hash)
}
verifyBundles()
const runtime = new Set([...files].filter(file=>
  ['package.json','package-lock.json','README.md','.env.example','gps-tracker/README.md','gps-tracker/background.cjs','gps-tracker/srgec-bus.service'].includes(file) ||
  file===tripReport || (file.startsWith('backend/') && !file.endsWith('.test.js'))
))
for (const app of ['student-app','admin-dashboard']) {
  const folder = 'frontend/'+app+'/dist'
  runtime.add(folder+'/index.html')
  if(app==='student-app') for(const asset of ['bus192.png','bus512.png','college.jpeg','campus.png','rider.png','sw.js','manifest.webmanifest','offline.html'])
    runtime.add(folder+'/'+asset)
  for(const asset of readdirSync(folder+'/assets')){
    assert.match(asset,/^[a-zA-Z0-9_.-]+\.(js|css|png|svg|webp|woff2)$/)
    runtime.add(folder+'/assets/'+asset)
  }
}
archive('srgec-bus',files)
archive('srgec-node',runtime)
