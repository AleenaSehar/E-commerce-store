import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <section className="status-page embedded">
      <p className="eyebrow">Not found</p>
      <h1>That admin page does not exist.</h1>
      <Link to="/">Return to overview</Link>
    </section>
  )
}
