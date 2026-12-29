import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { UserRound } from 'lucide-react'
import useAuth from './hooks/UseAuth'
import { useBus } from './hooks/useBus'
import { Contact, Status } from './Kit'
const titles = { pass: 'Digital bus pass', fees: 'Fees & payments', complaints: 'Complaints & feedback' }
function receipt(amount, id) {
  const a = document.createElement('a')
  a.href =
    'data:text/plain;charset=utf-8,' +
    encodeURIComponent(
      'SRGEC BusTrack · DEMO RECEIPT · No payment collected\n' + id + ' · INR ' + amount,
    )
  a.download = 'demo-' + id + '.txt'
  a.click()
}
export default function Services({ page }) {
  const { user, preview } = useAuth(),
    { bus } = useBus()
  const [paid, pay] = useState(false),
    [photo, upload] = useState(user.role === 'Student' ? '/rider.png' : ''),
    [items, add] = useState([
      { category: 'Bus delay', description: 'Pickup at Angaluru', status: 'In progress' },
      { category: 'Cleanliness', description: 'Seat maintenance', status: 'Resolved' },
    ])
  if (!preview)
    return (
      <>
        <h1>{titles[page]}</h1>
        <section className="panel">
          <p>Online access is not connected yet. Contact the college office for assistance.</p>
          <Contact />
          <a className="cta" href={'/preview/' + page + '?role=Student'}>
            Explore sample {page}
          </a>
        </section>
      </>
    )
  return (
    <>
      <h1>{titles[page]}</h1>
      {page === 'pass' ? (
        <section className="panel pass">
          <h2>SRGEC BusTrack · Sample pass</h2>
          {photo ? <img src={photo} alt="Rider" /> : <UserRound size={64} />}
          <label>
            Preview photo
            <input
              className="field"
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files[0]
                if (f) {
                  const reader = new FileReader()
                  reader.onload = () => upload(reader.result)
                  reader.readAsDataURL(f)
                }
              }}
            />
          </label>
          <h2>{user.name}</h2>
          <p>{user.id} · Computer Science & Engineering</p>
          <p>
            {bus.id} · {bus.routeId} · {bus.stop}
          </p>
          <p>Valid through 30 June 2027</p>
          <QRCodeSVG
            value={'DEMO ONLY · Not valid for travel · ' + user.id + ' ' + bus.id}
            marginSize={4}
          />
          <strong>Sample QR · Not valid for travel</strong>
        </section>
      ) : page === 'fees' ? (
        <>
          <div className="summary">
            <div className="panel">
              Paid<h2>{paid ? '₹24,000' : '₹12,000'}</h2>
            </div>
            <div className="panel">
              Pending<h2>{paid ? '₹0' : '₹12,000'}</h2>
            </div>
          </div>
          <section className="panel">
            <h2>Semester transport fee</h2>
            <p>Due 15 January 2027 · Simulation only. No money is collected.</p>
            {!paid ? (
              <>
                <select className="field" aria-label="Payment method">
                  <option>UPI</option>
                  <option>Debit card</option>
                  <option>Net banking</option>
                </select>
                <button className="cta" onClick={() => pay(true)}>
                  Simulate payment
                </button>
              </>
            ) : (
              <Status label="Paid" />
            )}
          </section>
          <section className="panel">
            <h2>Payment history</h2>
            {(paid ? ['BT002', 'BT001'] : ['BT001']).map((id) => (
              <div key={id} className="row">
                {id} · ₹12,000
                <button className="cta" onClick={() => receipt(12000, id)}>
                  Download receipt
                </button>
              </div>
            ))}
          </section>
        </>
      ) : (
        <>
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault()
              const f = e.target
              add([
                {
                  category: f.category.value,
                  description: f.description.value,
                  status: 'Submitted',
                  file: f.photo.files[0]?.name,
                },
                ...items,
              ])
              f.reset()
            }}
          >
            <h2>Raise a complaint</h2>
            <label>
              Category
              <select name="category" className="field">
                <option>Bus delay</option>
                <option>Safety</option>
                <option>Cleanliness</option>
                <option>Feedback</option>
              </select>
            </label>
            <label>
              Description
              <textarea required name="description" className="field" />
            </label>
            <label>
              Photo (optional)
              <input type="file" name="photo" accept="image/*" className="field" />
            </label>
            <p>Demo only. Nothing leaves this page.</p>
            <button className="cta">Submit demo complaint</button>
          </form>
          <section className="panel">
            <h2>My complaints</h2>
            {items.map((r, i) => (
              <div className="row" key={i}>
                <span>
                  {r.category} · {r.description} {r.file}
                </span>
                <Status label={r.status} />
              </div>
            ))}
          </section>
        </>
      )}
    </>
  )
}
