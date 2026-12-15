import React, { useState } from 'react';
import { Lock, Mail, ArrowRight, Layers, Sparkles, Bot, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import { apiFetch, User } from '../api';

interface LoginViewProps {
  onLogin: (token: string, user: User) => void;
}

const DEMO_USERS = [
  {
    label: 'Super Admin',
    email: 'admin@nike-admin.com',
    pass: 'Admin@123',
    badge: 'Full CRUD + Delete',
    dot: 'bg-indigo-600',
  },
  {
    label: 'Inventory Manager',
    email: 'manager@nike-admin.com',
    pass: 'Manager@123',
    badge: 'CRUD + Excel',
    dot: 'bg-teal-600',
  },
  {
    label: 'Data Analyst',
    email: 'analyst@nike-admin.com',
    pass: 'Analyst@123',
    badge: 'Read-Only',
    dot: 'bg-amber-500',
  },
];

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [email, setEmail] = useState('admin@nike-admin.com');
  const [password, setPassword] = useState('Admin@123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem('nike_admin_token', res.token);
      onLogin(res.token, res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex flex-col lg:flex-row">
      {/* Left Editorial Showcase Panel */}
      <div className="lg:w-[46%] bg-slate-950 text-white p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-indigo-200 mb-8">
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            <span>Nike D2C · Studio Ops Platform</span>
          </div>

          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight leading-tight">
            Agentic Inventory &amp;
            <span className="text-indigo-400"> Prompt Command</span> Center
          </h1>
          <p className="text-slate-400 text-sm mt-4 max-w-md leading-relaxed">
            An admin-first operations workspace combining real-time catalog control, Excel bulk pipelines, natural-language dashboards, and an RBAC-enforced MCP server.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3 my-10">
          {[
            { icon: Sparkles, title: 'Prompt Studio', desc: 'Natural-language CRUD & live charts' },
            { icon: Bot, title: 'Agentic JSON & MCP', desc: 'JWT-scoped tools on port 4100' },
            { icon: FileSpreadsheet, title: 'Excel Pipelines', desc: 'Bulk .xlsx & .csv upsert/export' },
            { icon: ShieldCheck, title: 'Strict RBAC', desc: 'Human & AI agent permission gates' },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm">
                <Icon className="w-4 h-4 text-indigo-400 mb-2" />
                <div className="text-xs font-semibold text-white">{f.title}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{f.desc}</div>
              </div>
            );
          })}
        </div>

        <div className="relative z-10 text-[11px] text-slate-500 flex items-center justify-between border-t border-white/10 pt-5">
          <span>Admin-Only Workspace · No Public Storefront</span>
          <span className="text-emerald-400 font-medium">● System Online</span>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200/90 rounded-2xl p-8 shadow-sm">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900">Sign in to Studio Ops</h2>
            <p className="text-xs text-slate-500 mt-1">Authenticate with your admin credentials or select a demo role below.</p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
            >
              <span>{loading ? 'Authenticating...' : 'Enter Workspace'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-7 pt-5 border-t border-slate-100">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">
              One-Click RBAC Demo Roles
            </div>
            <div className="space-y-2">
              {DEMO_USERS.map((u) => {
                const selected = email === u.email;
                return (
                  <button
                    key={u.email}
                    type="button"
                    onClick={() => {
                      setEmail(u.email);
                      setPassword(u.pass);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition flex items-center justify-between cursor-pointer ${
                      selected
                        ? 'bg-indigo-50/70 border-indigo-300'
                        : 'bg-slate-50/70 hover:bg-slate-100/80 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`w-2 h-2 rounded-full ${u.dot}`} />
                      <div>
                        <div className="text-xs font-semibold text-slate-800">{u.label}</div>
                        <div className="text-[11px] text-slate-500">{u.email}</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white text-slate-600 border border-slate-200">
                      {u.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
