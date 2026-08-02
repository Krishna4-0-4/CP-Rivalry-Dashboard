import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';

interface Snapshot {
  id: string;
  platform: string;
  rating: number | null;
  problemsSolved: number | null;
  rawData: Record<string, any>;
  fetchedAt: string;
}

export default function Dashboard() {
  const [handle, setHandle] = useState('');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || 'null');

  useEffect(() => {
    loadLatestSnapshot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadLatestSnapshot = async () => {
    try {
      const { data } = await api.get('/api/stats/me');
      setSnapshot(data.codeforces || null);
    } catch {
      // no snapshot saved yet - that's fine on a first visit
    } finally {
      setFetching(false);
    }
  };

  const handleFetchStats = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/api/stats/codeforces', { handle });
      setSnapshot(data.snapshot);
      setHandle('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 px-6 py-10">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-2xl font-bold">CP Rivalry Dashboard</h1>
          <button onClick={handleLogout} className="text-sm text-slate-400 hover:text-slate-200">
            Log out
          </button>
        </div>

        {user && <p className="text-slate-400 mb-6">Welcome, {user.name || user.email}</p>}

        {fetching ? (
          <p className="text-slate-500">Loading your stats...</p>
        ) : snapshot ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">Codeforces</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-slate-500 text-sm">Rating</p>
                <p className="text-2xl font-bold">{snapshot.rating ?? 'Unrated'}</p>
              </div>
              <div>
                <p className="text-slate-500 text-sm">Rank</p>
                <p className="text-2xl font-bold capitalize">{snapshot.rawData?.rank ?? '-'}</p>
              </div>
            </div>
            <p className="text-slate-600 text-xs mt-4">
              Last updated {new Date(snapshot.fetchedAt).toLocaleString()}
            </p>
          </div>
        ) : (
          <p className="text-slate-500 mb-6">No stats saved yet — link your handle below.</p>
        )}

        <form onSubmit={handleFetchStats} className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-4">
            {snapshot ? 'Refresh your Codeforces stats' : 'Link your Codeforces handle'}
          </h2>

          {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

          <div className="flex gap-3">
            <input
              type="text"
              placeholder="Codeforces handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 focus:outline-none focus:border-blue-500"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-500 transition-colors px-5 py-2 rounded-lg font-medium disabled:opacity-50"
            >
              {loading ? 'Fetching...' : 'Fetch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
