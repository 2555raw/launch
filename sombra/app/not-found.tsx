import Link from "next/link";

export default function NotFound() {
  return (
    <main className="final" style={{ marginTop: 0, minHeight: "70vh" }}>
      <div className="wrap">
        <h2>Nothing here.</h2>
        <p>This page is in the dark, even for us.</p>
        <div className="ctas">
          <Link href="/" className="btn btn-fire">Home</Link>
          <Link href="/app" className="btn btn-ghost">Coins</Link>
        </div>
      </div>
    </main>
  );
}
