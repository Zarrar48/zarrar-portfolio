import icons from '../data/icons.json'

export default function Icon({ name, size = 22 }) {
  if (!icons[name]) return null
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d={icons[name]} />
    </svg>
  )
}
