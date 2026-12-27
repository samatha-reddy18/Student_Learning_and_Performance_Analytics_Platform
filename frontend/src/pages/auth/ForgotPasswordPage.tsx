import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Loader2, ArrowLeft, Mail, CheckCircle } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export const ForgotPasswordPage: React.FC = () => {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [resetToken, setResetToken] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email }, { timeout: 15000 });
      setSent(true);
      if (res.data.reset_token) {
        setResetToken(res.data.reset_token);
      }
    } catch (err: any) {
      if (err?.code === 'ECONNABORTED' || err?.message?.includes('timeout')) {
        showToast('Request timed out. The server may be starting up — please try again in 30 seconds.', 'error');
      } else {
        showToast(getApiError(err), 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-sm p-8">
        {/* Logo */}
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <p className="font-bold text-slate-900">EduPulse Analytics</p>
            <p className="text-xs text-slate-500">Password Recovery</p>
          </div>
        </div>

        {!sent ? (
          <>
            <h1 className="text-2xl font-bold text-slate-900">Forgot your password?</h1>
            <p className="mt-1 text-sm text-slate-500">
              Enter your registered email and we'll send you a reset link.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
              {submitting ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
                  <p className="text-xs text-slate-400">Sending… this may take up to 30 seconds on first request.</p>
                </div>
              ) : 'Send Reset Link'}
              </button>
            </form>
          </>
        ) : (
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center">
                <CheckCircle className="w-7 h-7 text-emerald-500" />
              </div>
            </div>
            <h2 className="text-xl font-bold text-slate-900">Check your email</h2>
            <p className="text-sm text-slate-500">
              If <span className="font-semibold text-slate-700">{email}</span> is registered, a password reset link has been sent to that inbox.
            </p>

            {/* Demo mode: show token directly since no email provider is configured */}
            {resetToken && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-left space-y-2">
                <p className="text-xs font-bold text-amber-700">Demo Mode — No Email Provider Configured</p>
                <p className="text-xs text-amber-600">
                  SMTP is not set up yet. Use the link below to reset your password directly:
                </p>
                <Link
                  to={`/reset-password?token=${resetToken}`}
                  className="block text-xs font-semibold text-indigo-600 hover:underline break-all"
                >
                  Click here to reset password →
                </Link>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
};
