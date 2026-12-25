import Mark from './Mark'

// Between the painted page (2D) and the world (3D).
export default function Flip({ to, onFlip, plate }) {
  const flat = to === '2d'
  return (
    <button type="button" className={plate ? 'btn small flip' : 'link flip'} onClick={() => onFlip(to)} title={flat ? 'The same portfolio as paintings. It opens at once.' : 'The same portfolio as a world to walk through'}>
      <Mark of={flat ? 'brush' : 'world'} size={22} /><span>{flat ? '2D' : '3D'}<span className="long"> view</span></span>
    </button>
  )
}
