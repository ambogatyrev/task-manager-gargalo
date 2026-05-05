import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Button, Card, Input } from "../components/ui";

export function Login() {
  const { user, sendLink, completeSignIn } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    completeSignIn().then((u) => {
      if (u) nav("/", { replace: true });
    }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (user) nav("/", { replace: true });
  }, [user]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await sendLink(email);
      setSent(true);
    } catch (err: any) {
      setError(err.message ?? "Failed to send link");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <h1 className="text-xl font-semibold mb-1">Sign in</h1>
        <p className="text-sm text-slate-500 mb-5">We'll email you a magic link.</p>
        {sent ? (
          <div className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
            Check your inbox at <strong>{email}</strong>. Click the link from this device to finish signing in.
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <Input
              type="email"
              required
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Sending…" : "Send sign-in link"}
            </Button>
          </form>
        )}
        {error && <div className="text-sm text-red-600 mt-3">{error}</div>}
      </Card>
    </div>
  );
}
