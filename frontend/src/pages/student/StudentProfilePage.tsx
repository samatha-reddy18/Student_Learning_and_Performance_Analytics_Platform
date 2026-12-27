import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, KeyRound, LogOut, BookOpen, Mail, Hash, Building2, Eye, EyeOff } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Course } from '../../types';
import { Badge, PageHeader } from '../../components/ui';
import { validatePasswords, hasErrors, mapBackendError, PwErrors } from '../../hooks/usePasswordValidation';

const EMPTY_ERRORS: PwErrors = { current_password: null, new_password: null, confirm_password: null };

export const StudentProfilePage: React.FC = () => {
  const { user, updateUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [courses, setCourses] = useState<Course[]>([]);
  const [profile, setProfile] = useState({
    full_name: user?.full_name || '',
    department: user?.department || '',
    avatar_url: user?.avatar_url || '',
  });
  const [pw, setPw] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwErrors, setPwErrors] = useState<PwErrors>(EMPTY_ERRORS);
  const [showPw, setShowPw] = useState({ current: false, new: false, confirm: false });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    api.get('/courses').then((res) => setCourses(res.data.courses)).catch(() => {});
  }, []);

  if (!user) return null;

  const initials = user.full_name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put('/auth/profile', {
        full_name: profile.full_name,
        department: profile.department,
        avatar_url: profile.avatar_url.trim() || null,
      });
      updateUser(res.data.user);
      showToast('Profile updated successfully!', 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validatePasswords(pw);
    setPwErrors(errors);
    if (hasErrors(errors)) return;
    setSavingPw(true);
    try {
      await api.put('/auth/password', { current_password: pw.current_password, new_password: pw.new_password });
      setPw({ current_password: '', new_password: '', confirm_password: '' });
      setPwErrors(EMPTY_ERRORS);
      showToast('Password updated successfully!', 'success');
    } catch (err) {
      const msg = mapBackendError(getApiError(err));
      if (msg.toLowerCase().includes('current')) {
        setPwErrors((prev) => ({ ...prev, current_password: msg }));
      } else {
        showToast(msg, 'error');
      }
    } finally {
      setSavingPw(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Profile"
        subtitle="Manage your profile details, view enrolled courses, and keep your password secure."
        actions={
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        }
      />

      {/* Profile Header Card */}
      <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] flex flex-col sm:flex-row items-center gap-5">
        {user.avatar_url ? (
          <img src={user.avatar_url} alt={user.full_name} className="w-20 h-20 rounded-full object-cover border-2 border-blue-200 shadow-sm" />
        ) : (
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-2xl font-extrabold flex items-center justify-center shadow-md shrink-0">
            {initials}
          </div>
        )}
        <div className="text-center sm:text-left flex-1">
          <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
            <h2 className="text-xl font-extrabold text-slate-900">{user.full_name}</h2>
            <Badge variant="emerald">{user.role}</Badge>
          </div>
          <div className="mt-2 flex flex-wrap justify-center sm:justify-start gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {user.email}</span>
            <span className="inline-flex items-center gap-1 font-mono"><Hash className="w-3.5 h-3.5" /> ID: {user.roll_number || 'Not assigned'}</span>
            <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> {user.department || 'Computer Science'}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Edit Profile */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] space-y-4"
        >
          <h3 className="text-base font-bold text-slate-900">Account Details</h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              required
              value={profile.full_name}
              onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
            <select
              value={profile.department}
              onChange={(e) => setProfile({ ...profile, department: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="CSE">CSE</option>
              <option value="IT">IT</option>
              <option value="AIML">AIML</option>
              <option value="Other">Other</option>
              {profile.department && !['CSE', 'IT', 'AIML', 'Other'].includes(profile.department) && (
                <option value={profile.department}>{profile.department}</option>
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Profile Picture URL (optional)</label>
            <input
              type="url"
              value={profile.avatar_url}
              onChange={(e) => setProfile({ ...profile, avatar_url: e.target.value })}
              placeholder="https://example.com/photo.jpg"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-slate-400">Email (read-only)</p>
              <p className="font-semibold text-slate-700 truncate">{user.email}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-slate-400">Student ID (read-only)</p>
              <p className="font-semibold text-slate-700 font-mono">{user.roll_number || '-'}</p>
            </div>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Save className="w-4 h-4" /> {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {/* Change Password */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] space-y-4"
        >
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-4.5 h-4.5 text-[#2563eb]" /> Change Password
          </h3>
          {(['current', 'new', 'confirm'] as const).map((field) => (
            <div key={field}>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {field === 'current' ? 'Current Password' : field === 'new' ? 'New Password' : 'Confirm New Password'}
              </label>
              <div className="relative">
                <input
                  type={showPw[field] ? 'text' : 'password'}
                  required minLength={field === 'current' ? 1 : 8}
                  value={pw[`${field}_password` as keyof typeof pw]}
                  onChange={(e) => {
                    const updated = { ...pw, [`${field}_password`]: e.target.value };
                    setPw(updated);
                    setPwErrors(validatePasswords(updated));
                  }}
                  className={`w-full rounded-xl border px-3.5 pr-11 py-2.5 text-sm outline-none focus:ring-2 transition-colors ${
                    pwErrors[`${field}_password` as keyof PwErrors]
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-300 focus:border-blue-500 focus:ring-blue-500/20'
                  }`}
                />
                <button type="button" onClick={() => setShowPw({ ...showPw, [field]: !showPw[field] })}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" tabIndex={-1}>
                  {showPw[field] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {pwErrors[`${field}_password` as keyof PwErrors] && (
                <p className="mt-1 text-xs text-rose-500">{pwErrors[`${field}_password` as keyof PwErrors]}</p>
              )}
            </div>
          ))}
          <button type="submit" disabled={savingPw}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
            <KeyRound className="w-4 h-4" /> {savingPw ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Enrolled Courses Summary */}
      <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
        <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
          <BookOpen className="w-4.5 h-4.5 text-emerald-500" /> Enrolled Courses ({courses.length})
        </h3>
        <div className="flex flex-wrap gap-2.5">
          {courses.map((c) => (
            <div key={c.id} className="rounded-xl bg-[#f8fbff] border border-slate-200/70 px-4 py-2 text-xs">
              <span className="font-bold text-[#2563eb] mr-1.5">{c.code}</span>
              <span className="font-semibold text-slate-800">{c.title}</span>
              <span className="ml-2 text-slate-400">({c.progress_pct || 0}%)</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
