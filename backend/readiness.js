const fs = require('node:fs')
const path = require('node:path')

function verifyBundles(root = path.resolve(__dirname, '../frontend')) {
  for (const [name, prefix] of [
    ['student-app', '/'],
    ['admin-dashboard', '/admin/'],
  ]) {
    const dist = path.join(root, name, 'dist')
    const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
    const files = Array.from(html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g), (match) => match[1])
    if (!files.some((url) => url.endsWith('.js'))) throw Error('Missing entry script for ' + name)
    for (const url of files) {
      if (!url.startsWith(prefix + 'assets/') || url.includes('..'))
        throw Error('Unexpected asset path ' + url)
      const stat = fs.statSync(path.join(dist, url.slice(prefix.length)))
      if (!stat.isFile() || !stat.size) throw Error('Empty asset ' + url)
    }
  }
}

module.exports = { verifyBundles }
