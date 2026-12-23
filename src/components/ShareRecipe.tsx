import { Copy, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { toast } from "../lib/stores";
import { Sheet } from "./ui";

export function ShareRecipe({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  async function update(method: "GET" | "POST" | "DELETE") {
    setBusy(true);
    setError("");
    try {
      const { path } = await api.share(id, method);
      setUrl(path ? new URL(path, location.origin).href : "");
      if (method === "DELETE") toast("Public link revoked");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { void update("GET"); }, [id]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast("Public link copied");
    } catch {
      window.prompt("Copy this public link", url);
    }
  }

  return (
    <Sheet title="Share recipe" onClose={onClose}>
      <p>Anyone with the link can read this recipe and see future edits without signing in. Your notes and ratings stay private.</p>
      {error ? <p role="alert" className="error-box">{error}</p> : null}
      {busy ? <div className="spinner" /> : error ? (
        <button className="btn" onClick={() => update("GET")}>Try again</button>
      ) : url ? (
        <>
          <input className="input" aria-label="Public recipe link" value={url} readOnly onFocus={e => e.target.select()} />
          <div className="row wrap" style={{ marginTop: 16, gap: 10 }}>
            <button className="btn primary" onClick={copy}><Copy size={18} /> Copy link</button>
            {typeof navigator.share === "function" && (
              <button className="btn" onClick={() => navigator.share({ title, url }).catch(e => {
                if (e.name !== "AbortError") toast("Could not share. Try copying the link.", "error");
              })}><Share2 size={18} /> Share</button>
            )}
            <a className="btn" href={url} target="_blank" rel="noreferrer">Preview</a>
          </div>
          <button className="btn small" style={{ marginTop: 20, color: "var(--chili)" }}
            onClick={() => { if (confirm("Revoke this link for everyone who has it?")) void update("DELETE"); }}>
            Revoke link
          </button>
        </>
      ) : (
        <button className="btn primary" onClick={() => update("POST")}>Create public link</button>
      )}
    </Sheet>
  );
}
