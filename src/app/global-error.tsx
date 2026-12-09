"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#f4f6f9",
          color: "#12151c",
        }}
      >
        <div
          style={{
            maxWidth: 480,
            padding: 32,
            background: "#fff",
            border: "1px solid #e4e8f0",
            borderRadius: 14,
            textAlign: "center",
          }}
        >
          <h1 style={{ margin: 0, fontSize: 28 }}>Aether hit a fatal error</h1>
          <p style={{ marginTop: 12, color: "#5c6578", fontSize: 14 }}>
            The app shell failed. Retry, or reload the page.
          </p>
          {error.digest ? (
            <p style={{ marginTop: 8, color: "#8b93a7", fontSize: 12 }}>
              Ref: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 20,
              padding: "10px 16px",
              borderRadius: 12,
              border: 0,
              background: "#3b4f9c",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
