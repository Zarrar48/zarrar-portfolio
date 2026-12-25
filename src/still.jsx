import { StrictMode } from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import App from './App'
import Shelter from './components/Shelter'
import Welcome from './components/Welcome'

// What a visitor sees before any script has run (see tools/still.js): the whole
// painted page, and the first moment of the welcome screen.
const none = () => {}
export const page = () => renderToString(<StrictMode><Shelter>{(n) => <App key={n} />}</Shelter></StrictMode>)
export const gate = () => renderToStaticMarkup(<Welcome stage="loading" lit={false} crowned={0} onEnter={none} onScroll={none} onFlip={none} />)
