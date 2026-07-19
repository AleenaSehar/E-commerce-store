import { Outlet } from 'react-router-dom'
import Header from './Header.jsx'

export default function Layout() {
  return (
    <div className="app-shell">
      <Header />
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="page-width">
          <p>Soleil &amp; Sage · Fashion, footwear, and beauty</p>
        </div>
      </footer>
    </div>
  )
}
