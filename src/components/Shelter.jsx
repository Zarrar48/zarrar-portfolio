import { Component } from 'react'
import { links } from '../data/profile'

// If something ever breaks, the visitor lands on the painted page, never on an empty one.
export default class Shelter extends Component {
  state = { broken: false, falls: 0 }

  static getDerivedStateFromError() { return { broken: true } }

  componentDidCatch(error) {
    console.error(error)
    document.documentElement.dataset.view = '2d'
    document.documentElement.classList.remove('locked')
    if (this.state.falls < 2) this.setState((s) => ({ broken: false, falls: s.falls + 1 }))
  }

  render() {
    const { broken, falls } = this.state
    if (!broken) return this.props.children(falls)
    return falls < 2 ? null : <p className="fallen">Something broke on this page. Write to me at <a href={`mailto:${links.email}`}>{links.email}</a>, or load the page again.</p>
  }
}
