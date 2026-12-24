export default function LoadingPage() {
  return <main className="loading-screen">
    <span className="brand-mark" aria-hidden="true">F</span>
    <h1>Loading FOGE Studio</h1>
    <p role="status" aria-live="polite">Preparing your workspace…</p>
  </main>;
}
