import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import Layout from "./components/Layout";
import { Spinner } from "./components/ui";
import Accounts from "./pages/Accounts";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import Practice from "./pages/Practice";
import Rivalry from "./pages/Rivalry";

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Signing you in…" />;

  // Frontend route guard: unauthenticated visitors only ever see the auth pages.
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="rivalry" element={<Rivalry />} />
        <Route path="rivalry/:id" element={<Rivalry />} />
        <Route path="practice" element={<Practice />} />
        <Route path="accounts" element={<Accounts />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/register" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
