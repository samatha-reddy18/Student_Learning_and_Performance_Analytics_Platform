import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraduationCap, Sparkles, ShieldCheck, BarChart3, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiError } from '../../api/client';

const DEMO_ACCOUNTS = [
  { label: 'Admin', name: 'Dr. Kavita Rao', email: 'admin@edupulse.edu', password: 'Admin@123', color: 'bg-violet-50 border-violet-200 text-violet-700 hover:bg-violet-100' },
  { label: 'Instructor', name: 'Prof. Arjun Mehta', email: 'arjun.mehta@edupulse.edu', password: 'Instructor@123', color: 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100' },
  { label: 'Student', name: 'Rohan Sharma', email: 'rohan.sharma@edupulse.edu', password: 'Student@123', color: 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100' },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.full_name}!`, 'success');
      navigate('/dashboard');
    } catch (err) {
      showToast(getApiError(err, 'Invalid login credentials'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (acc: (typeof DEMO_ACCOUNTS)[number]) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setSubmitting(true);
    try {
      const user = await login(acc.email, acc.password);
      showToast(`Signed in as ${user.role}: ${user.full_name}`, 'success');
      navigate('/dashboard');
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 grid lg:grid-cols-2">
      {/* Left Hero */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-indigo-700 via-indigo-800 to-violet-900 p-12 text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_20%_20%,#fff_0%,transparent_45%)]" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">EduPulse Analytics</p>
            <p className="text-xs text-indigo-200">Student Learning & Performance Platform</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            AI-powered assessments &amp; real-time learning analytics.
          </h1>
          <p className="mt-4 text-indigo-100 text-base leading-relaxed">
            Manage courses, generate review-gated MCQ questions directly from study materials, run persistent-timer exams, and deliver personalized recommendations automatically.
          </p>

          <div className="mt-8 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-white/10"><Sparkles className="w-4.5 h-4.5" /></div>
              <div>
                <p className="font-semibold text-sm">Instructor-Approved AI Question Studio</p>
                <p className="text-xs text-indigo-200">Gemini / OpenAI with built-in NLP generator requiring zero personal API keys.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-white/10"><ShieldCheck className="w-4.5 h-4.5" /></div>
              <div>
                <p className="font-semibold text-sm">Strict Exam Integrity &amp; RBAC</p>
                <p className="text-xs text-indigo-200">Server-synced persistent timers, duplicate submission blocking &amp; hidden answer keys.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-white/10"><BarChart3 className="w-4.5 h-4.5" /></div>
              <div>
                <p className="font-semibold text-sm">Live SQL Analytics &amp; Recommendations</p>
                <p className="text-xs text-indigo-200">Topic-wise diagnostics trigger targeted study links whenever scores fall below 50%.</p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-indigo-200/80">
          PostgreSQL Relational Storage · React 18 · Express 5 · TypeScript
        </p>
      </div>

      {/* Right Sign-in Card */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-slate-900">EduPulse Analytics</p>
              <p className="text-xs text-slate-500">Student Learning Platform</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-8">
            <h2 className="text-2xl font-bold text-slate-900">Sign in</h2>
            <p className="mt-1 text-sm text-slate-500">Access your personalized academic workspace.</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@edupulse.edu"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors shadow-sm"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Sign In <ArrowRight className="w-4 h-4" /></>}
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-slate-100">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-3">
                One-Click Demo Logins
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => quickLogin(acc)}
                    className={`rounded-xl border px-3 py-2 text-left transition-colors ${acc.color}`}
                  >
                    <p className="text-xs font-bold">{acc.label}</p>
                    <p className="text-[11px] opacity-80 truncate">{acc.name}</p>
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-slate-400 leading-relaxed">
                Tip: Student <span className="font-medium text-slate-600">rohan.sharma@edupulse.edu</span> has weak topics (&lt;50%) with live recommendations and an unattempted exam ready for timer refresh testing.
              </p>
            </div>

            <p className="mt-6 text-center text-sm text-slate-500">
              New student?{' '}
              <Link to="/register" className="font-semibold text-indigo-600 hover:underline">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
