import { readFileSync, readdirSync } from 'node:fs'
import { dirname, posix } from 'node:path'
import assert from 'node:assert/strict'

const pages = [
  'README.md',
  'SECURITY.md',
  'CONTRIBUTING.md',
  'gps-tracker/README.md',
  'docs/DEVELOPMENT.md',
  'docs/OPERATIONS.md',
  'docs/OFFICE.md',
  'docs/bustrack/README.md',
  'docs/reports/README.md',
]
let checked = 0
for (const page of pages) {
  const markdown = readFileSync(page, 'utf8')
  for (const [, href] of markdown.matchAll(/\]\(([^)]+)\)/g)) {
    if (/^[a-z]+:/i.test(href)) continue
    const [file, anchor] = href.split('#')
    const target = file ? posix.join(dirname(page), file).replace(/\/$/, '') : page
    assert.ok(!target.startsWith('..') && !posix.isAbsolute(target), href)
    let folder = '.'
    for (const part of target.split('/')) {
      assert.ok(readdirSync(folder).includes(part), page + ' has a broken link to ' + href)
      folder = posix.join(folder, part)
    }
    if (anchor && target.endsWith('.md')) {
      const headings = [...readFileSync(target, 'utf8').matchAll(/^#+ (.+)$/gm)]
      assert.ok(
        headings.some(
          ([, title]) =>
            title
              .toLowerCase()
              .replace(/[^\w -]/g, '')
              .replaceAll(' ', '-') === anchor,
        ),
        page + ' has a missing heading at ' + href,
      )
    }
    checked++
  }
}
console.log(checked, 'local documentation links checked')
