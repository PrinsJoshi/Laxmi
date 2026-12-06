"use client";

/** Last-resort boundary (errors in the root layout). Must render its own <html>/<body> and cannot use the app CSS. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f6f3ec", color: "#1e2a25", display: "grid", minHeight: "100vh", placeItems: "center", textAlign: "center", padding: 24 }}>
        <div>
          <h1 style={{ fontWeight: 500 }}>Something went wrong</h1>
          <p style={{ color: "#5b665f" }}>Please try again, or call us on +91 77377 57026.</p>
          <button onClick={() => retry()} style={{ marginTop: 16, padding: "12px 24px", borderRadius: 12, border: 0, background: "#1f4d3b", color: "#f6f3ec", fontSize: 16, cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
