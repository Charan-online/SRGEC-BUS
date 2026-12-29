import { useState, useEffect, useRef } from 'react'
import api from './api'
import { template, csv, excel, batches, readStudents, reviewRows, prepare } from './studentFiles'

function stopKey(stop) {
  return stop?.trim().replace(/\s+/g, ' ').toLowerCase()
}

function Placement({ routes, value, onChange, required = false }) {
  const choices = routes.filter((r) => stopKey(r.stop) === stopKey(value.stop))
  return (
    <>
      <label>
        Boarding stop
        <select
          required={required}
          value={choices[0]?.stop || ''}
          onChange={(e) => {
            const stop = e.target.value
            const matches = routes.filter((r) => stopKey(r.stop) === stopKey(stop))
            onChange({ stop, route: matches.length === 1 ? matches[0].route : '' })
          }}
        >
          <option value="">Choose stop</option>
          {[...new Set(routes.map((r) => r.stop))].sort().map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        Route
        <select
          required={required}
          value={value.route || ''}
          onChange={(e) => onChange({ stop: value.stop, route: e.target.value })}
        >
          <option value="">Choose route</option>
          {choices.map((r) => (
            <option key={r.route}>{r.route}</option>
          ))}
        </select>
      </label>
    </>
  )
}

function Preview({ rows, setRows, review, submit, dirty, setDirty, routes }) {
  const [selected, select] = useState([])
  const [common, choose] = useState({})
  const [page, go] = useState(0)
  const [issues, filter] = useState(false)
  const valid = rows.filter((r) => !r.error)
  const skipped = rows.filter((r) => r.skipped)
  const errors = rows.filter((r) => r.error)
  const displayed = issues ? errors : rows
  const current = Math.min(page, Math.max(0, Math.ceil(displayed.length / 25) - 1))
  function update(lines, change) {
    setRows(
      rows.map((r) =>
        lines.includes(r.line) && !r.skipped
          ? { ...r, ...change, unassigned: false, error: 'Review changes' }
          : r,
      ),
    )
    setDirty(true)
  }
  return (
    <section>
      <h2>Review students</h2>
      <p>
        {rows.length} total · {valid.length} ready · {skipped.length} skipped ·{' '}
        {errors.length - skipped.length} to check
      </p>
      <div className="line">
        <button
          aria-pressed={issues}
          onClick={() => {
            filter(!issues)
            go(0)
          }}
        >
          {issues ? 'Show all' : 'Show issues only'}
        </button>
        {!!errors.length && (
          <button
            onClick={() =>
              csv(
                errors.map(({ line, id, name, route, stop, error }) => ({
                  line,
                  id,
                  name,
                  route,
                  stop,
                  error,
                })),
                'student-errors.csv',
              )
            }
          >
            Download Error Report
          </button>
        )}
      </div>
      <details>
        <summary>Assign one stop to multiple students ({selected.length} selected)</summary>
        <div className="fields">
          <Placement routes={routes} value={common} onChange={choose} />
          <div>
            <button
              disabled={!common.route || !selected.length}
              onClick={() => {
                update(selected, common)
                select([])
              }}
            >
              Apply to selected
            </button>
          </div>
        </div>
      </details>
      <label>
        <input
          type="checkbox"
          checked={!!selected.length && selected.length === rows.length - skipped.length}
          onChange={(e) =>
            select(e.target.checked ? rows.filter((r) => !r.skipped).map((r) => r.line) : [])
          }
        />{' '}
        Select all eligible rows
      </label>
      {displayed.slice(current * 25, current * 25 + 25).map((r) => (
        <div className="review-row" key={r.line}>
          <label>
            <input
              type="checkbox"
              disabled={r.skipped}
              checked={selected.includes(r.line)}
              onChange={(e) =>
                select(e.target.checked ? [...selected, r.line] : selected.filter((n) => n !== r.line))
              }
            />{' '}
            Row {r.line} · {r.id} · {r.name}
          </label>
          <span>
            {r.stop || 'Unassigned'} {r.route && ' / ' + r.route}
          </span>
          <strong className={r.error ? 'issue' : 'ready'}>{r.error || 'Ready'}</strong>
          {!r.skipped && (
            <details>
              <summary>Edit</summary>
              <div className="fields">
                <label>
                  Student ID
                  <input value={r.id} onChange={(e) => update([r.line], { id: e.target.value })} />
                </label>
                <label>
                  Full name
                  <input value={r.name} onChange={(e) => update([r.line], { name: e.target.value })} />
                </label>
                <Placement routes={routes} value={r} onChange={(v) => update([r.line], v)} />
                <button onClick={() => update([r.line], { password: '' })}>Generate new password</button>
              </div>
            </details>
          )}
        </div>
      ))}
      {displayed.length > 25 && (
        <div className="line">
          <button disabled={!current} onClick={() => go(current - 1)}>
            Previous
          </button>
          Page {current + 1} of {Math.ceil(displayed.length / 25)}
          <button disabled={(current + 1) * 25 >= displayed.length} onClick={() => go(current + 1)}>
            Next
          </button>
        </div>
      )}
      <div className="actions">
        {dirty ? (
          <button className="primary" onClick={review}>
            Review changes
          </button>
        ) : (
          <button className="primary" disabled={!valid.length} onClick={() => submit(valid)}>
            Import Valid Students ({valid.length})
          </button>
        )}
      </div>
    </section>
  )
}

export default function Registration({ buses, run, refresh, children, pending }) {
  const [mode, change] = useState('Add Student')
  const [rows, setRows] = useState([])
  const [dirty, setDirty] = useState(false)
  const [place, setPlace] = useState({})
  const [saved, setSaved] = useState([])
  const [notice, say] = useState('')
  const [error, warn] = useState('')
  const [progress, report] = useState('')
  const [paste, type] = useState('')
  const [downloaded, mark] = useState(false)
  useEffect(() => {
    pending(saved.length > 0 && !downloaded)
  }, [pending, saved, downloaded])
  const result = useRef(null)
  const routes = []
  for (const b of buses.filter((b) => b.enabled))
    for (const s of b.stops)
      if (!routes.some((r) => r.route === b.routeId && r.stop === s.name))
        routes.push({ route: b.routeId, stop: s.name })
  useEffect(() => {
    if (error || notice || progress) result.current?.scrollIntoView({ block: 'nearest' })
  }, [error, notice, progress])
  useEffect(() => {
    if (!progress && (!saved.length || downloaded)) return
    function protect(e) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', protect)
    return () => window.removeEventListener('beforeunload', protect)
  }, [progress, saved, downloaded])
  function perform(label, task) {
    warn('')
    say('')
    report(label)
    run(async () => {
      try {
        await task()
      } catch (e) {
        warn(e.message || 'Check the file and try again.')
      } finally {
        report('')
      }
    })
  }
  function review(source) {
    perform('Checking students…', async () => {
      const input = source ? await readStudents(source) : rows
      const clean = input.map(({ id, name, password, route, stop, line, unassigned }) => ({
        id,
        name,
        password,
        route,
        stop,
        line,
        unassigned,
      }))
      setRows(await reviewRows(clean))
      setDirty(false)
      type('')
    })
  }
  function submit(valid, form, another) {
    perform('Saving students…', async () => {
      let done = 0
      try {
        for (const group of batches(valid.map(prepare))) {
          report('Saving students · ' + done + ' of ' + valid.length + ' complete')
          await api('admin/import', { rows: group })
          done += group.length
          setSaved((prev) => [...prev, ...group])
          mark(false)
          if (!form) setRows((prev) => prev.filter((r) => !group.some((g) => g.id === r.id && !r.error)))
        }
        if (form) {
          form.reset()
          setPlace({})
          say('Student registered successfully. ' + valid[0].id.toUpperCase())
          if (!another) change('Manage Students')
        } else {
          const skipped = rows.filter((r) => r.skipped).length
          const invalid = rows.length - skipped - done
          say(
            'Upload successful. ' +
              done +
              ' ' +
              (done === 1 ? 'student' : 'students') +
              ' imported. ' +
              skipped +
              ' skipped. ' +
              invalid +
              ' need correction.',
          )
        }
      } catch (e) {
        if (!form) setDirty(true)
        throw Error(
          e.message +
            ' ' +
            done +
            ' confirmed. Check the directory before retrying. Reset the password for any account missing from the credentials download.',
          { cause: e },
        )
      } finally {
        refresh()
      }
    })
  }
  function reset() {
    if (saved.length && !downloaded && !confirm('Clear these credentials without downloading them?'))
      return false
    setRows([])
    setSaved([])
    say('')
    warn('')
    type('')
    setDirty(false)
    return true
  }
  return (
    <>
      <nav aria-label="Student tasks">
        {['Add Student', 'Bulk Import', 'Manage Students'].map((m) => (
          <button
            key={m}
            aria-pressed={mode === m}
            onClick={() => {
              change(m)
              warn('')
              say('')
            }}
          >
            {m}
          </button>
        ))}
      </nav>
      <div ref={result}>
        {progress && <p role="status">{progress}</p>}
        {error && <p role="alert">{error}</p>}
        {notice && (
          <p role="status" className="import-success">
            {notice}
          </p>
        )}
        {!!saved.length && (
          <section>
            <h2>
              {saved.length} new {saved.length === 1 ? 'account' : 'accounts'}
            </h2>
            <p>
              Download passwords before leaving Students. Keep the file private. Leaving this tab clears
              the credentials.
            </p>
            <div className="actions">
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await excel(
                      [
                        ['id', 'name', 'password', 'route', 'stop'],
                        ...saved.map((r) => [r.id.toUpperCase(), r.name, r.password, r.route, r.stop]),
                      ],
                      'student-credentials.xlsx',
                    )
                    mark(true)
                  } catch {
                    warn('Download failed. Retry before leaving this page.')
                  }
                }}
              >
                Download Student Credentials
              </button>
              <button onClick={() => change('Manage Students')}>View Registered Students</button>
              <button
                onClick={() => {
                  if (reset()) change('Bulk Import')
                }}
              >
                Import Another File
              </button>
              <button onClick={reset}>Clear session</button>
            </div>
          </section>
        )}
      </div>
      {mode === 'Manage Students' ? (
        children
      ) : mode === 'Add Student' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget
            const values = Object.fromEntries(new FormData(form))
            submit(
              [{ ...values, ...place, id: values.id.trim(), name: values.name.trim() }],
              form,
              e.nativeEvent.submitter?.value === 'another',
            )
          }}
        >
          <h2>Register student</h2>
          <p>Choose a stop to find its route. A unique password is generated automatically.</p>
          <div className="fields">
            <label>
              Student ID
              <input name="id" required maxLength={64} />
            </label>
            <label>
              Full name
              <input name="name" required maxLength={100} />
            </label>
            <Placement routes={routes} value={place} onChange={setPlace} required />
          </div>
          <details>
            <summary>Use a college-issued password</summary>
            <label>
              Password
              <input name="password" type="password" autoComplete="new-password" minLength={12} />
            </label>
          </details>
          <div className="actions">
            <button className="primary">Save Student</button>
            <button value="another">Save &amp; Add Another</button>
          </div>
        </form>
      ) : (
        <>
          {!rows.length ? (
            <section>
              <h2>Import students</h2>
              <p>
                Include Student ID, Student Name and Boarding Stop. Route and password are optional. Use
                text for IDs with leading zeros.
              </p>
              <div className="actions">
                <button
                  onClick={() =>
                    perform('Preparing template…', () => excel([template], 'students.xlsx'))
                  }
                >
                  Download Excel Template
                </button>
                <button onClick={() => csv([template], 'students.csv')}>Download CSV Template</button>
              </div>
              <label>
                Choose CSV or Excel file · up to 1,000 students
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  onChange={(e) => {
                    const file = e.target.files[0]
                    e.target.value = ''
                    if (file) {
                      if (file.size > 2000000) return warn('Choose a file smaller than 2 MB.')
                      review(file)
                    }
                  }}
                />
              </label>
              <label>
                Paste spreadsheet rows with headers
                <textarea rows={4} value={paste} onChange={(e) => type(e.target.value)} />
              </label>
              <button disabled={!paste.trim()} onClick={() => review(paste)}>
                Review pasted rows
              </button>
            </section>
          ) : (
            <>
              <Preview
                rows={rows}
                setRows={setRows}
                routes={routes}
                dirty={dirty}
                setDirty={setDirty}
                review={() => review()}
                submit={submit}
              />
              <button
                onClick={() => {
                  setRows([])
                  say('')
                  warn('')
                }}
              >
                Discard remaining rows
              </button>
            </>
          )}
        </>
      )}
    </>
  )
}
