import Icon from './Icon'

// The sign of a profile: LinkedIn, GitHub, Contra or Upwork.
export default function Platform({ of, size = 20 }) {
  return of.icon ? <Icon name={of.icon} size={size} /> : <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d="M17.500 7a7.500 7.500 0 1 0 0 10" fill="none" stroke="currentColor" strokeWidth="3.4" /></svg>
}
