import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import '@fontsource/grenze/latin-600.css'
import '@fontsource/faculty-glyphic/latin-400.css'
import './index.css'
import './saga.css'
import App from './App.jsx'
import Shelter from './components/Shelter.jsx'

const root = document.getElementById('root')
const app = <StrictMode><Shelter>{(n) => <App key={n} />}</Shelter></StrictMode>
// The painted page is already there in a built site. React takes it over as it is.
if (document.documentElement.dataset.view === '2d' && root.firstElementChild) hydrateRoot(root, app)
else createRoot(root).render(app)
