import { useState, useEffect, useCallback } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import axios from 'axios';
import {
  LayoutDashboard, TrendingUp, TrendingDown, BarChart2,
  LogOut, Plus, X, Activity, DollarSign, Zap, RefreshCw,
  AlertCircle, Globe
} from 'lucide-react';

/* ── Helpers ────────────────────────────────────────────────────── */
const decodeJwt = (token: string) => {
  try { return JSON.parse(atob(token.split('.')[1])); }
  catch { return null; }
};

/* ── Types ──────────────────────────────────────────────────────── */
interface Ticker {
  ticker: string;
  price: number | null;
  volume: number | null;
  momentum: number | null;
  prediction: string | null;
  confidence: number | null;
  reasoning: string | null;
}

interface MarketEntry {
  ticker: string;
  prediction: string | null;
  confidence: number | null;
  reasoning: string | null;
  created_at: string | null;
}

/* ── Prediction Badge ───────────────────────────────────────────── */
function PredBadge({ pred }: { pred: string | null }) {
  if (!pred) return <span className="badge pending">Pending</span>;
  const cls = pred.toUpperCase().includes('GROW') ? 'grow' : 'lose';
  const Icon = cls === 'grow' ? TrendingUp : TrendingDown;
  return (
    <span className={`badge ${cls}`}>
      <Icon size={11} />
      {cls === 'grow' ? 'GROW' : 'LOSE'}
    </span>
  );
}

/* ── Show More ───────────────────────────────────────────────────── */
function ShowMore({ text, limit = 200 }: { text: string; limit?: number }) {
  const [expanded, setExpanded] = useState(false);
  if (text.length <= limit) return <>{text}</>;
  return (
    <>
      {expanded ? text : text.slice(0, limit) + '…'}
      {' '}
      <button
        onClick={() => setExpanded(e => !e)}
        style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'var(--berry-primary)', fontSize: 'inherit',
          padding: 0, fontWeight: 600, textDecoration: 'underline dotted'
        }}
      >
        {expanded ? 'Show less' : 'Show more'}
      </button>
    </>
  );
}

/* ── Sidebar ─────────────────────────────────────────────────────── */
function Sidebar({ userProfile, dbProfile, currentTab, setTab, handleLogout }: any) {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon">📈</div>
        <div>
          <h2>Stockly</h2>
          <span>AI Intelligence</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        <span className="nav-section-label">Menu</span>
        <div className={`nav-item ${currentTab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}>
          <LayoutDashboard size={18} className="nav-icon" />
          Dashboard
        </div>
        <div className="nav-item">
          <BarChart2 size={18} className="nav-icon" />
          Market Feed
        </div>
        <div className="nav-item">
          <TrendingUp size={18} className="nav-icon" />
          Watchlist
        </div>
        {dbProfile?.role === 'admin' && (
          <div className={`nav-item ${currentTab === 'admin' ? 'active' : ''}`} onClick={() => setTab('admin')}>
            <Globe size={18} className="nav-icon" />
            Admin Portal
          </div>
        )}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          {userProfile?.picture
            ? <img src={userProfile.picture} alt="avatar" />
            : <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, flexShrink: 0 }}>
              {userProfile?.name?.[0] ?? 'U'}
            </div>}
          <div className="user-details">
            <div className="user-name">{userProfile?.name ?? 'User'}</div>
            <div className="user-role">Trader</div>
          </div>
          <button className="logout-btn" onClick={handleLogout} title="Logout">
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}

/* ── Dashboard ───────────────────────────────────────────────────── */
function MainDashboard({ sessionToken, userProfile, dbProfile, handleLogout }: any) {
  const [currentTab, setTab] = useState('dashboard');
  const [tickers, setTickers] = useState<Ticker[]>([]);
  const [market, setMarket] = useState<MarketEntry[]>([]);
  const [newTicker, setNewTicker] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const authHeaders = { headers: { Authorization: `Bearer ${sessionToken}` } };

  const fetchAll = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const [watchRes, mktRes] = await Promise.all([
        axios.get('/api/watchlist', authHeaders),
        axios.get('/api/market-sentiment', authHeaders),
      ]);
      setTickers(Array.isArray(watchRes.data) ? watchRes.data : []);
      setMarket(Array.isArray(mktRes.data) ? mktRes.data : []);
      setLastUpdated(new Date());
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) handleLogout();
    } finally {
      setRefreshing(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    fetchAll();
    const t = setInterval(fetchAll, 60_000);
    return () => clearInterval(t);
  }, [fetchAll]);

  const addTicker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTicker.trim()) return;
    setLoading(true); setError('');
    try {
      await axios.post('/api/watchlist', { ticker: newTicker.toUpperCase() }, authHeaders);
      setNewTicker('');
      await fetchAll();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to add ticker');
    } finally {
      setLoading(false);
    }
  };

  const removeTicker = async (ticker: string) => {
    try {
      await axios.delete(`/api/watchlist/${ticker}`, authHeaders);
      await fetchAll();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to remove ticker');
    }
  };

  return (
    <div className="shell">
      <Sidebar userProfile={userProfile} dbProfile={dbProfile} currentTab={currentTab} setTab={setTab} handleLogout={handleLogout} />

      <div className="main-content">
        {/* Top Bar */}
        <div className="topbar">
          <div>
            <div className="topbar-title">{currentTab === 'admin' ? 'Admin Portal' : 'Dashboard'}</div>
            <div className="topbar-breadcrumb">Home / {currentTab === 'admin' ? 'Admin' : 'Dashboard'}</div>
          </div>
          <div className="topbar-right">
            {lastUpdated && (
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Updated: {lastUpdated.toLocaleTimeString()}
              </span>
            )}
            <div className="status-chip">
              <span className="status-dot" />
              Live · Auto-refreshes every 60s
            </div>
            <button
              className="btn-secondary"
              onClick={() => fetchAll(true)}
              disabled={refreshing}
            >
              <RefreshCw size={14} />
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Page Body */}
        {currentTab === 'admin' ? (
          <AdminDashboard sessionToken={sessionToken} />
        ) : (
          <div className="page-body">

            {/* ─── Hero Stat Cards ───────────────────────── */}
            <div className="hero-cards">
              <div className="hero-card purple">
                <div className="hero-card-icon"><BarChart2 size={20} /></div>
                <div className="hero-card-value">{tickers.length}</div>
                <div className="hero-card-label">Tracked Tickers</div>
              </div>
              <div className="hero-card blue">
                <div className="hero-card-icon"><Globe size={20} /></div>
                <div className="hero-card-value">{market.length}</div>
                <div className="hero-card-label">Market Entries</div>
              </div>
              <div className="hero-card teal">
                <div className="hero-card-icon"><TrendingUp size={20} /></div>
                <div className="hero-card-value">
                  {market.filter(m => m.prediction?.toUpperCase().includes('GROW')).length}
                </div>
                <div className="hero-card-label">Bullish Signals</div>
              </div>
              <div className="hero-card green">
                <div className="hero-card-icon"><Activity size={20} /></div>
                <div className="hero-card-value">
                  {market.length > 0
                    ? `${(market.reduce((s, m) => s + (m.confidence ?? 0), 0) / market.length * 100).toFixed(0)}%`
                    : '—'}
                </div>
                <div className="hero-card-label">Avg Confidence</div>
              </div>
            </div>

            {/* ─── Add Ticker Form ───────────────────────── */}
            <div className="add-ticker-card">
              <div className="card-icon">
                <Plus size={20} />
              </div>
              <div className="add-ticker-text">
                <h3>Track a New Ticker</h3>
                <p>Enter a stock symbol to start AI-powered sentiment monitoring</p>
              </div>
              <form onSubmit={addTicker} className="add-ticker-form">
                <input
                  className="ticker-input"
                  type="text"
                  placeholder="AAPL, TSLA…"
                  value={newTicker}
                  onChange={e => setNewTicker(e.target.value)}
                  disabled={loading}
                  maxLength={6}
                />
                <button className="btn-primary" type="submit" disabled={loading}>
                  <Plus size={15} />
                  {loading ? 'Adding…' : 'Add'}
                </button>
              </form>
            </div>
            {error && (
              <div className="error-msg" style={{ marginTop: -16, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 6 }}>
                <AlertCircle size={14} /> {error}
              </div>
            )}

            {/* ─── My Watchlist ──────────────────────────── */}
            <div className="section-header">
              <div>
                <div className="section-title">My Watchlist</div>
                <div className="section-subtitle">AI-powered sentiment for your tracked stocks</div>
              </div>
              <span className="section-badge">{tickers.length} Tickers</span>
            </div>

            <div className="cards-grid">
              {tickers.map((t) => (
                <div className="ticker-card" key={t.ticker}>
                  <div className="card-top">
                    <div className="ticker-symbol-wrap">
                      <span className="ticker-symbol">{t.ticker}</span>
                      <span className="ticker-label">Tracked Stock</span>
                    </div>
                    <div className="card-actions">
                      <PredBadge pred={t.prediction} />
                      <button
                        className="remove-btn"
                        onClick={() => removeTicker(t.ticker)}
                        title="Remove"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="divider" />

                  <div className="stat-row">
                    <span className="stat-label"><DollarSign size={13} /> Price</span>
                    <span className="stat-val">{t.price ? `$${t.price.toFixed(2)}` : '—'}</span>
                  </div>
                  <div className="stat-row">
                    <span className="stat-label"><Activity size={13} /> Volume</span>
                    <span className="stat-val">{t.volume ? t.volume.toLocaleString() : '—'}</span>
                  </div>
                  <div className="stat-row">
                    <span className="stat-label"><Zap size={13} /> Momentum</span>
                    <span className={`stat-val ${t.momentum && t.momentum > 0 ? 'positive' : t.momentum && t.momentum < 0 ? 'negative' : ''}`}>
                      {t.momentum != null ? (t.momentum > 0 ? `+${t.momentum.toFixed(2)}` : t.momentum.toFixed(2)) : '—'}
                    </span>
                  </div>

                  {t.confidence != null && (
                    <>
                      <div className="stat-row" style={{ marginTop: 8 }}>
                        <span className="stat-label">AI Confidence</span>
                        <span className="stat-val">{(t.confidence * 100).toFixed(1)}%</span>
                      </div>
                      <div className="confidence-bar-wrap">
                        <div className="confidence-bar" style={{ width: `${(t.confidence * 100).toFixed(1)}%` }} />
                      </div>
                    </>
                  )}

                  {t.reasoning && (
                    <div className="reasoning-box">
                      <ShowMore text={t.reasoning} />
                    </div>
                  )}
                </div>
              ))}

              {tickers.length === 0 && (
                <div className="empty-state" style={{ gridColumn: '1/-1' }}>
                  <BarChart2 size={48} />
                  <p>No tickers tracked yet. Add one above to start AI monitoring.</p>
                </div>
              )}
            </div>

            {/* ─── General Market Sentiment ──────────────── */}
            <div className="section-header" style={{ marginTop: 8 }}>
              <div>
                <div className="section-title">
                  <Globe size={15} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6, color: 'var(--berry-primary)' }} />
                  General Market Sentiment
                </div>
                <div className="section-subtitle">Top 10 AI-analyzed tickers from the latest news cycle</div>
              </div>
              <span className="section-badge">Top 10</span>
            </div>

            <div className="market-card">
              {market.length > 0 ? (
                <table className="market-table">
                  <thead>
                    <tr>
                      <th>Ticker</th>
                      <th>Signal</th>
                      <th>Confidence</th>
                      <th>AI Reasoning</th>
                      <th>Last Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {market.map((m, i) => (
                      <tr key={`${m.ticker}-${i}`}>
                        <td><span className="ticker-pill">{m.ticker}</span></td>
                        <td><PredBadge pred={m.prediction} /></td>
                        <td>
                          {m.confidence != null
                            ? <span style={{ fontWeight: 600, color: 'var(--berry-primary)' }}>{(m.confidence * 100).toFixed(1)}%</span>
                            : '—'}
                        </td>
                        <td>
                          <div className="reasoning-truncate">
                            {m.reasoning ? <ShowMore text={m.reasoning} limit={120} /> : '—'}
                          </div>
                        </td>
                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                          {m.created_at ? new Date(m.created_at).toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="empty-state">
                  <Globe size={42} />
                  <p>No general market sentiment data yet.<br />Run Pipeline 1 to populate this table.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Login ───────────────────────────────────────────────────────── */
function LoginPage({ onLogin }: { onLogin: (cred: any) => void }) {
  return (
    <div className="login-shell">
      <div className="login-left">
        <div className="login-left-logo">📈</div>
        <h1>Stockly AI</h1>
        <p>Real-time trading intelligence powered by local LLMs and live market data.</p>

        <div className="login-features">
          {[
            { icon: '🤖', text: 'AI-powered news sentiment analysis' },
            { icon: '📊', text: 'Real-time market price & momentum' },
            { icon: '🔔', text: 'Fusion alerts via Slack notifications' },
          ].map(f => (
            <div className="login-feature" key={f.text}>
              <div className="login-feature-icon">{f.icon}</div>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="login-right">
        <div className="login-form-wrap" style={{ animation: 'fadeIn 0.5s ease-out' }}>
          <div className="login-title">Welcome back 👋</div>
          <div className="login-subtitle">
            Sign in with your Google account to access the dashboard. Your data stays private.
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8 }}>
            <GoogleLogin
              onSuccess={onLogin}
              onError={() => console.error('Login Failed')}
              useOneTap
              theme="outline"
              size="large"
              shape="rectangular"
              text="signin_with"
            />
          </div>

          <div className="login-divider">
            <hr /><span>Secure · Private · Local AI</span><hr />
          </div>

          <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', textAlign: 'center', lineHeight: 1.6 }}>
            By signing in you agree that your watchlist is stored on your own server.<br />
            No data is shared with third parties.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Admin Dashboard ─────────────────────────────────────────────── */
function AdminDashboard({ sessionToken }: { sessionToken: string }) {
  const [users, setUsers] = useState<any[]>([]);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await axios.get('/api/admin/users', { headers: { Authorization: `Bearer ${sessionToken}` } });
      setUsers(res.data);
    } catch (err) { }
  }, [sessionToken]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const approveUser = async (id: number) => {
    await axios.put(`/api/admin/users/${id}/approve`, {}, { headers: { Authorization: `Bearer ${sessionToken}` } });
    fetchUsers();
  };

  const updateRole = async (id: number, role: string) => {
    await axios.put(`/api/admin/users/${id}`, { role }, { headers: { Authorization: `Bearer ${sessionToken}` } });
    fetchUsers();
  };

  return (
    <div className="page-body">
      <div className="section-header">
        <div>
          <div className="section-title">User Management</div>
          <div className="section-subtitle">Approve registrations and manage roles</div>
        </div>
      </div>
      <div className="market-card" style={{ marginTop: 16 }}>
        <table className="market-table">
          <thead>
            <tr><th>Email</th><th>Name</th><th>Role</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td>{u.email}</td>
                <td>{u.name}</td>
                <td>
                  <select value={u.role} onChange={e => updateRole(u.id, e.target.value)} style={{ background: 'var(--surface-color)', color: '#fff', border: '1px solid var(--border-color)', padding: 4, borderRadius: 4 }}>
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </td>
                <td>{u.status === 'active' ? <PredBadge pred="grow" /> : <span className="badge pending">Pending</span>}</td>
                <td>
                  {u.status === 'pending' && <button onClick={() => approveUser(u.id)} className="btn-primary" style={{ padding: '4px 8px', fontSize: '0.75rem' }}>Approve</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Pending Page ────────────────────────────────────────────────── */
function PendingPage({ handleLogout }: { handleLogout: () => void }) {
  return (
    <div className="login-shell" style={{ justifyContent: 'center', alignItems: 'center' }}>
      <div className="login-right" style={{ width: '100%', maxWidth: 500, margin: 0, padding: 40, borderRadius: 20 }}>
        <div style={{ textAlign: 'center' }}>
          <div className="card-icon" style={{ margin: '0 auto 20px', width: 60, height: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--berry-primary)', borderRadius: '50%' }}><Globe size={30} color="#fff" /></div>
          <h2 style={{ marginBottom: 10 }}>Registration Pending</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 30, lineHeight: 1.6 }}>
            Your account request has been received. An administrator must approve your access before you can view the dashboard.
          </p>
          <button className="btn-secondary" onClick={handleLogout} style={{ margin: '0 auto' }}>
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Root ────────────────────────────────────────────────────────── */
export default function App() {
  const [sessionToken, setSessionToken] = useState<string | null>(localStorage.getItem('token'));
  const [userProfile, setUserProfile] = useState<any>(() => {
    try {
      const p = localStorage.getItem('profile');
      return p && p !== 'undefined' ? JSON.parse(p) : null;
    } catch { return null; }
  });

  const [dbProfile, setDbProfile] = useState<any>(null);
  const [loadingAuth, setLoadingAuth] = useState(false);

  useEffect(() => {
    if (sessionToken) {
      setLoadingAuth(true);
      axios.get('/api/me', { headers: { Authorization: `Bearer ${sessionToken}` } })
        .then(res => setDbProfile(res.data))
        .catch(err => {
          if (axios.isAxiosError(err) && (err.response?.status === 401 || err.response?.status === 403)) {
            handleLogout();
          }
        })
        .finally(() => setLoadingAuth(false));
    } else {
      setDbProfile(null);
    }
  }, [sessionToken]);

  const handleLoginSuccess = (credentialResponse: any) => {
    if (!credentialResponse.credential) return;
    const decoded = decodeJwt(credentialResponse.credential);
    localStorage.setItem('token', credentialResponse.credential);
    localStorage.setItem('profile', JSON.stringify(decoded));
    setSessionToken(credentialResponse.credential);
    setUserProfile(decoded);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('profile');
    setSessionToken(null);
    setUserProfile(null);
    setDbProfile(null);
  };

  if (!sessionToken) {
    return <LoginPage onLogin={handleLoginSuccess} />;
  }

  if (loadingAuth || !dbProfile) {
    return <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>Loading...</div>;
  }

  if (dbProfile.status === 'pending') {
    return <PendingPage handleLogout={handleLogout} />;
  }

  return (
    <MainDashboard
      sessionToken={sessionToken}
      userProfile={userProfile}
      dbProfile={dbProfile}
      handleLogout={handleLogout}
    />
  );
}
