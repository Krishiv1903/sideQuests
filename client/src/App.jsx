import { Link, Route, Routes } from 'react-router';
import { useAuth } from './auth.jsx';
import AuthPage from './pages/AuthPage.jsx';
import HomePage from './pages/HomePage.jsx';
import ListPage from './pages/ListPage.jsx';
import JoinPage from './pages/JoinPage.jsx';

export default function App() {
  const { user, loading, error, retry, logout } = useAuth();

  if (loading) return <p className="p-8 text-center text-muted">Loading…</p>;
  if (error) {
    return (
      <div className="mx-auto max-w-sm space-y-3 p-8 text-center">
        <p className="error">{error}</p>
        <button className="btn-primary" onClick={retry}>Try again</button>
      </div>
    );
  }

  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <Link to="/" className="font-display text-2xl font-extrabold tracking-tight">sideQuests</Link>
          {user && (
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm text-muted">{user.name}</span>
              <button className="btn-text shrink-0" onClick={logout}>Log out</button>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-8 pb-20">
        <Routes>
          <Route path="/join/:token" element={<JoinPage />} />
          <Route path="/" element={user ? <HomePage /> : <AuthPage />} />
          <Route path="/lists/:id" element={user ? <ListPage /> : <AuthPage />} />
          <Route
            path="*"
            element={<p>That page does not exist. <Link className="underline" to="/">Go to your lists</Link></p>}
          />
        </Routes>
      </main>
    </>
  );
}
