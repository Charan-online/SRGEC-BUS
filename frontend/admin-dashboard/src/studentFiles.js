import Papa from 'papaparse'
import api from './api.js'

export const template = ['Student ID', 'Student Name', 'Boarding Stop']
const headers = {
  studentid: 'id',
  id: 'id',
  studentname: 'name',
  fullname: 'name',
  name: 'name',
  boardingstop: 'stop',
  stop: 'stop',
  route: 'route',
  routeid: 'route',
  password: 'password',
}

export async function readStudents(source) {
  let matrix
  if (typeof source !== 'string' && /\.xlsx$/i.test(source.name)) {
    const { readSheet } = await import('read-excel-file/browser')
    matrix = await readSheet(source)
  } else {
    const result = Papa.parse(typeof source === 'string' ? source : await source.text(), {
      skipEmptyLines: 'greedy',
      delimitersToGuess: [',', '\t', ';'],
    })
    if (result.errors.length) throw Error('Check spreadsheet delimiters and quotation marks.')
    matrix = result.data
  }
  const [first, ...data] = matrix
  const fields = first?.map((h) => headers[String(h).toLowerCase().replace(/[ _-]/g, '')])
  if (
    !fields?.includes('id') ||
    !fields.includes('name') ||
    fields.some((f) => !f) ||
    new Set(fields).size !== fields.length
  )
    throw Error('Include the template headers. Route and password are optional columns.')
  if (!data.length || data.length > 1000) throw Error('Choose 1 to 1,000 students.')
  return data.map((values, i) => {
    if (values.length > fields.length) throw Error('Extra columns in row ' + (i + 2))
    const row = Object.fromEntries(fields.map((key, j) => [key, String(values[j] ?? '')]))
    return { ...row, line: i + 2, unassigned: fields.includes('password') && !row.route && !row.stop }
  })
}

export function batches(rows) {
  const groups = []
  let group = [],
    size = 12
  for (const row of rows) {
    const bytes = new TextEncoder().encode(JSON.stringify(row)).length + 1
    if (bytes > 32000) throw Error('Row ' + row.line + ' is too large.')
    if (group.length === 50 || size + bytes > 32768) {
      groups.push(group)
      group = []
      size = 12
    }
    group.push(row)
    size += bytes
  }
  if (group.length) groups.push(group)
  return groups
}

export async function reviewRows(rows) {
  const seen = new Set()
  const result = []
  for (const group of batches(rows)) {
    const checked = await api('admin/import/preview', { rows: group })
    checked.forEach((row, i) => {
      const item = { ...group[i], ...row }
      if (row.id && seen.has(row.id)) Object.assign(item, { skipped: true, error: 'Repeated ID' })
      seen.add(row.id)
      result.push(item)
    })
  }
  return result
}

export function prepare(row) {
  const password =
    row.password ||
    'S' +
      Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('')
  return {
    id: row.id,
    name: row.name,
    password,
    route: row.route,
    stop: row.stop,
    unassigned: !!row.unassigned,
  }
}

export async function excel(rows, file) {
  const { default: write } = await import('write-excel-file/browser')
  await write(
    rows.map((row) => row.map((value) => ({ value: String(value ?? ''), type: String }))),
    { columns: rows[0].map(() => ({ width: 30 })) },
  ).toFile(file)
}
export function csv(rows, file) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([Papa.unparse(rows, { escapeFormulae: true })], { type: 'text/csv;charset=utf-8' }),
  )
  link.download = file
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
