import { Swords } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { ErrorBox } from "../components/ui";

export default function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { login, register } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (isLogin) await login(identifier, password);
      else await register(email, username, password);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-surface p-12 lg:flex">
        <div className="flex items-center gap-2">
          <Swords className="text-me" />
          <span className="font-display text-xl font-extrabold">CP Rivalry</span>
        </div>
        <div>
          <h1 className="max-w-md text-5xl font-extrabold leading-[1.05]">
            Your rating, your rival&rsquo;s rating, one chart.
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted">
            Link Codeforces, LeetCode and CodeChef, challenge a friend, and let the weak-topic finder pick what you should solve next.
          </p>
        </div>
        <p className="text-sm text-muted">Reads only public profile data. No platform passwords needed.</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <h2 className="text-3xl font-extrabold">{isLogin ? "Welcome back" : "Create your account"}</h2>
          {error ? <ErrorBox error={error} /> : null}

          {isLogin ? (
            <div>
              <label className="label" htmlFor="identifier">Email or username</label>
              <input id="identifier" className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" required />
            </div>
          ) : (
            <>
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
              </div>
              <div>
                <label className="label" htmlFor="username">Username</label>
                <input id="username" className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" pattern="[A-Za-z0-9_]{3,20}" title="3–20 letters, numbers or underscores" required />
              </div>
            </>
          )}
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={isLogin ? "current-password" : "new-password"} minLength={isLogin ? 1 : 8} required />
            {!isLogin && <p className="mt-1 text-xs text-muted">At least 8 characters.</p>}
          </div>

          <button className="btn-primary w-full" disabled={busy}>
            {busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
          </button>
          <p className="text-center text-sm text-muted">
            {isLogin ? "New here? " : "Already registered? "}
            <Link className="font-semibold text-me hover:underline" to={isLogin ? "/register" : "/login"}>
              {isLogin ? "Create an account" : "Sign in"}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
