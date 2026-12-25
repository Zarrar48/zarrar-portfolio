import marks from 'virtual:marks'

// The address of a file, with the mark of what is in it (see tools/marks.js).
export const fresh = (src) => (marks[src] ? `${src}?v=${marks[src]}` : src)

const read = (name) => { try { return sessionStorage.getItem(name) } catch { return null } }
const write = (name, value) => { try { sessionStorage.setItem(name, value) } catch { /* private window */ } }

// Loads the page again, into the 3D world.
const reload = () => {
  write('view', '3d')
  const { pathname, hash } = location
  history.replaceState(null, '', read('view') === '3d' ? pathname + hash : `${pathname}?view=3d${hash}`)
  location.reload()
}

export const again = {
  // The visitor wants the world anyway, or the graphics card gave up once: it is built in its lightest form.
  get light() { return read('light') === '1' },
  lightly() { write('light', '1'); try { localStorage.removeItem('heavy') } catch { /* private window */ } reload() },
  // The site has changed since this page was opened, and a part of it is gone: once, the page helps itself.
  itself() { if (read('afresh') || !navigator.onLine) return false; write('afresh', '1'); if (!read('afresh')) return false; reload(); return true },
  went() { try { sessionStorage.removeItem('afresh') } catch { /* private window */ } },
  stay() { write('view', '2d') },
}
