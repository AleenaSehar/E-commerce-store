import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <section className="page-width empty-state">
      <p className="eyebrow">404 error</p>
      <h1>We could not find that page.</h1>
      <p>The link may be outdated, or the page may have moved.</p>
      <Link className="primary-link" to="/">
        Return home
      </Link>
    </section>
  )
}
