import { BusFront, Sun, Moon, Phone } from 'lucide-react'
import { useState } from 'react'
export function Brand() {
  return (
    <strong className="brand">
      <BusFront size={34} />
      SRGEC BusTrack
    </strong>
  )
}
export function Theme() {
  const [dark, set] = useState(() => document.documentElement.dataset.theme === 'dark')
  return (
    <button
      className="icon"
      aria-label="Dark mode"
      aria-pressed={dark}
      onClick={() => {
        const theme = dark ? 'light' : 'dark'
        document.documentElement.dataset.theme = theme
        set(!dark)
        localStorage.setItem('bt-theme', theme)
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}
export function Language() {
  return (
    <label>
      Navigation language
      <select
        className="field"
        value={localStorage.getItem('bt-lang') || 'en'}
        onChange={(e) => {
          localStorage.setItem('bt-lang', e.target.value)
          location.reload()
        }}
      >
        <option value="en">English</option>
        <option value="te">తెలుగు</option>
      </select>
    </label>
  )
}
export function Contact() {
  return (
    <a
      className="call"
      href="https://gecgudlavalleru.ac.in/contact_us.php"
      target="_blank"
      rel="noreferrer"
    >
      <Phone size={17} />
      Contact college office
    </a>
  )
}
export function Status({ label }) {
  return (
    <span className="status" data-label={label}>
      {label}
    </span>
  )
}
