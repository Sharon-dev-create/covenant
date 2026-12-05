import Link from 'next/link';

export default function NotFound() {
  return (
    <main id="main" className="workspace dashboard" tabIndex={-1}>
      <header className="page-header">
        <h1>Page not found</h1>
        <p>The page you requested is unavailable.</p>
      </header>
      <p><Link className="text-link" href="/dashboard">Return to dashboard</Link></p>
    </main>
  );
}
