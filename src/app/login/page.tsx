'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, ArrowRight } from 'lucide-react';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@crm.local', role: 'ADMIN' },
  { label: 'Sales', email: 'sales@crm.local', role: 'SALES' },
  { label: 'Marketing', email: 'marketing@crm.local', role: 'MARKETING' },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@crm.local');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal login');
        return;
      }
      router.push('/');
      router.refresh();
    } catch {
      setError('Terjadi kesalahan jaringan');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex items-center justify-center p-4">
      <div className="w-full max-w-[380px] space-y-6">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-indigo-600 flex items-center justify-center">
            <div className="w-2.5 h-2.5 rounded-sm bg-white" />
          </div>
          <div>
            <h1 className="text-[15px] font-semibold tracking-tight text-zinc-950">PulseCRM</h1>
            <p className="text-[11px] text-zinc-500">Enterprise Revenue & Social Intelligence</p>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5 shadow-xs">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">Masuk ke Workspace</h2>
            <p className="text-xs text-zinc-500 mt-0.5">Gunakan kredensial tim Anda untuk mengakses sistem.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md pl-9 pr-3 text-[13px] text-zinc-900 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md pl-9 pr-3 text-[13px] text-zinc-900 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-md px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-9 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-[13px] font-medium rounded-md transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>{loading ? 'Memproses...' : 'Lanjutkan'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="pt-4 border-t border-zinc-200">
            <div className="text-[11px] text-zinc-500 mb-2">
              Quick Demo Access <span className="font-mono text-zinc-600">(password123)</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => {
                const selected = email === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword('password123');
                    }}
                    className={`text-left px-2.5 py-2 rounded-md border transition cursor-pointer ${
                      selected
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-950'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:border-zinc-300'
                    }`}
                  >
                    <div className="text-[11px] font-medium">{acc.label}</div>
                    <div className="text-[10px] font-mono text-zinc-500">{acc.role}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[11px] text-zinc-500">
          <a href="/privacy-policy" className="hover:text-zinc-800 hover:underline">
            Privacy Policy
          </a>
          <span>·</span>
          <a href="/terms" className="hover:text-zinc-800 hover:underline">
            Terms of Service
          </a>
          <span>·</span>
          <a href="/data-deletion" className="hover:text-zinc-800 hover:underline">
            Data Deletion
          </a>
        </div>
      </div>
    </div>
  );
}
