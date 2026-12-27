import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Loader2, Eye, EyeOff, CheckCircle, ArrowLeft } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { validatePasswords, hasErrors, mapBackendError, PwErrors } from '../../hooks/usePasswordValidation';

const EMPTY_ERRORS: PwErrors = { current_password: null, new_password: null, confirm_password: null };

export const ChangePasswordPage: React.FC = () => {
  const { showToast } = useToast();

  const [form, setForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [errors, setErrors] = useState<PwErrors>(EMPTY_ERRORS);
  const [show, setShow] = useState({ current: false, new: false, confirm: false });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const toggle = (field: 'current' | 'new' | 'confirm') =>
    setShow((prev) => ({ ...prev, [field]: !prev[field] }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validatePasswords(form);
    setErrors(errs);
    if (hasErrors(errs)) return;
    setSubmitting(true);
    try {
      await api.put('/auth/password', {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      setDone(true);
      showToast('Password updated successfully!', 'success');
    } catch (err) {
      const msg = mapBackendError(getApiError(err));
      if (msg.toLowerCase().includes('current')) {
        setErrors((prev) => ({ ...prev, current_password: msg }));
      } else {
        showToast(msg, 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fields = [
    { key: 'current' as const, label: 'Current Password', field: 'current_password' as const },
    { key: 'new' as const, label: 'New Password', field: 'new_password' as const, hint: 'Min. 8 characters' },
    { key: 'confirm' as const, label: 'Confirm New Password', field: 'confirm_password' as const },
  ];

  return (
    <div className="max-w-lg mx-auto mt-10 px-4">
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Change Password</h1>
            <p className="text-xs text-slate-500">Update your account password</p>
          </div>
        </div>

        {!done ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            {fields.map(({ key, label, field, hint }) => (
              <div key={key}>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>
                <div className="relative">
                  <input
                    type={show[key] ? 'text' : 'password'}
                    required
                    minLength={key === 'current' ? 1 : 8}
                    value={form[field]}
                    onChange={(e) => {
                      const updated = { ...form, [field]: e.target.value };
                      setForm(updated);
                      setErrors(validatePasswords(updated));
                    }}
                    placeholder={hint}
                    className={`w-full rounded-xl border px-3.5 pr-11 py-2.5 text-sm outline-none focus:ring-2 transition-colors ${
                      errors[field]
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
                    }`}
                  />
                  <button type="button" onClick={() => toggle(key)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" tabIndex={-1}>
                    {show[key] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors[field] && (
                  <p className="mt-1 text-xs text-rose-500">{errors[field]}</p>
                )}
              </div>
            ))}

            <div className="pt-2 flex items-center gap-3">
              <button type="submit" disabled={submitting}
                className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Update Password'}
              </button>
              <Link to="/dashboard" className="text-sm font-semibold text-slate-500 hover:text-slate-700">
                Cancel
              </Link>
            </div>
          </form>
        ) : (
          <div className="text-center space-y-4 py-6">
            <div className="flex justify-center">
              <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center">
                <CheckCircle className="w-7 h-7 text-emerald-500" />
              </div>
            </div>
            <h2 className="text-xl font-bold text-slate-900">Password updated!</h2>
            <p className="text-sm text-slate-500">Your password has been changed successfully.</p>
            <Link to="/dashboard"
              className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
