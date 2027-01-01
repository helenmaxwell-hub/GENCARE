import React, { useState } from 'react';
import { ArrowLeft, Building2, Lock, ShieldCheck, User } from 'lucide-react';
import { hmsApi, setHmsToken } from './hmsApi';
import { STARTER_ACCOUNTS } from './hmsConfig';

interface HmsLoginPageProps {
  onSuccess: () => void;
  onExit: () => void;
}

export function HmsLoginPage({ onSuccess, onExit }: HmsLoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await hmsApi.login(username.trim(), password);
      setHmsToken(res.token);
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <div className="lg:w-5/12 bg-gradient-to-br from-slate-900 via-slate-900 to-teal-900 text-white p-8 lg:p-12 flex flex-col justify-between">
        <div>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-xs text-teal-200 hover:text-white mb-8 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Public Website
          </button>
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-teal-300" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">GENCARE HMS Platform</h1>
              <p className="text-[11px] text-teal-200">Connected Multi-Department Hospital System</p>
            </div>
          </div>
          <h2 className="text-2xl lg:text-3xl font-bold leading-snug">
            Separate dashboards for every department, centrally managed by one Super Admin.
          </h2>
          <p className="text-sm text-slate-300 mt-4 leading-relaxed">
            Every employee signs in with an individual role-based account. All clinical, diagnostic, pharmacy, inpatient, and billing workflows share one synchronized backend with server-side permission checks and audit logs.
          </p>
        </div>

        <div className="mt-8 pt-6 border-t border-white/10 text-xs text-slate-300 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" />
          <span>Passwords are stored as salted scrypt hashes. Session tokens stay strictly in memory and are revoked on logout.</span>
        </div>
      </div>

      <div className="flex-1 p-6 lg:p-12 flex flex-col justify-center max-w-2xl mx-auto w-full">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 lg:p-8 shadow-xs">
          <h3 className="text-xl font-bold text-slate-900">Staff Sign In</h3>
          <p className="text-xs text-slate-500 mt-1">Sign in with your individual hospital username and password.</p>

          {error && (
            <div className="mt-4 px-3 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Username or Email</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. superadmin or dr.ayesha"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign In to Department Workspace'}
            </button>
          </form>
        </div>

        <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-semibold text-slate-700 mb-2">Individual Department Test Accounts (Click to Autofill)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
            {STARTER_ACCOUNTS.map((acc) => (
              <button
                key={acc.username}
                type="button"
                onClick={() => {
                  setUsername(acc.username);
                  setPassword(acc.password);
                  setError('');
                }}
                className="text-left px-2.5 py-2 rounded-lg border border-slate-100 hover:border-teal-300 hover:bg-teal-50/40 text-[11px] transition-colors cursor-pointer"
              >
                <div className="font-semibold text-slate-800">{acc.dept}</div>
                <div className="font-mono text-slate-500">{acc.username} · {acc.password}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
