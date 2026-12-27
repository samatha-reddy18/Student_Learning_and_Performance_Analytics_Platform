import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, KeyRound, LogOut, Mail, Phone, Building2, Award, Hash, Pencil, X, Eye, EyeOff, GraduationCap } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge, PageHeader } from '../../components/ui';
import { validatePasswords, hasErrors, mapBackendError, PwErrors } from '../../hooks/usePasswordValidation';

const EMPTY_ERRORS: PwErrors = { current_password: null, new_password: null, confirm_password: null };

export const InstructorProfilePage: React.FC = () => {
  const { user, updateUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [editMode, setEditMode] = useState(false);
  const [profile, setProfile] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    qualification: user?.qualification || '',
    avatar_url: user?.avatar_url || '',
  });
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [pwErrors, setPwErrors] = useState<PwErrors>(EMPTY_ERRORS);
  const [showPw, setShowPw] = useState({ current: false, new: false, confirm: false });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  if (!user) return null;

  const initials = user.full_name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

  const openEdit = () => {
    setProfile({
      full_name: user.full_name || '',
      phone: user.phone || '',
      qualification: user.qualification || '',
      avatar_url: user.avatar_url || '',
    });
    setEditMode(true);
  };

  const cancelEdit = () => setEditMode(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile.full_name.trim()) { showToast('Full name is required.', 'error'); return; }
    setSavingProfile(true);
    try {
      const res = await api.put('/auth/profile', {
        full_name: profile.full_name.trim(),
        phone: profile.phone.trim() || null,
        qualification: profile.qualification.trim() || null,
        avatar_url: profile.avatar_url.trim() || null,
      });
      updateUser(res.data.user);
      showToast('Profile updated successfully!', 'success');
      setEditMode(false);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Instructor Profile"
        subtitle="Manage your personal information, contact details, and account security."
        actions={
          <button onClick={() => { logout(); navigate('/login'); }}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100">
            <LogOut className="w-4 h-4" /> Logout
          </button>
        }
      />

      {!editMode ? (
        /* ── VIEW MODE ── */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Profile Card */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
              {/* Banner */}
              <div className="h-24 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600" />
              <div className="px-6 pb-6 -mt-10">
                <div className="flex items-end justify-between mb-4">
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt={user.full_name}
                      className="w-20 h-20 rounded-2xl object-cover border-4 border-white shadow-lg" />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-2xl font-extrabold flex items-center justify-center border-4 border-white shadow-lg">
                      {initials}
                    </div>
                  )}
                  <button onClick={openEdit}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">
                    <Pencil className="w-3 h-3" /> Edit Profile
                  </button>
                </div>
                <h2 className="text-lg font-extrabold text-slate-900">{user.full_name}</h2>
                <div className="mt-1">
                  <Badge variant="indigo"><GraduationCap className="w-3 h-3 mr-1" /> INSTRUCTOR</Badge>
                </div>
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </div>
                  {user.roll_number && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Hash className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="font-mono">{user.roll_number}</span>
                    </div>
                  )}
                  {user.phone && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{user.phone}</span>
                    </div>
                  )}
                  {user.department && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{user.department}</span>
                    </div>
                  )}
                  {user.qualification && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Award className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{user.qualification}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Info + Password */}
          <div className="lg:col-span-2 space-y-6">
            {/* Personal Info */}
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
              <h3 className="text-base font-bold text-slate-900 mb-4">Personal Information</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: 'Full Name', value: user.full_name },
                  { label: 'Email Address', value: user.email, note: 'read-only' },
                  { label: 'Phone Number', value: user.phone || '—' },
                  { label: 'Employee ID', value: user.roll_number || '—', note: 'read-only' },
                  { label: 'Qualification', value: user.qualification || '—' },
                  { label: 'Department', value: user.department || '—', note: 'admin-controlled' },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl bg-slate-50 border border-slate-100 px-4 py-3">
                    <p className="text-xs text-slate-400 font-medium mb-0.5">
                      {item.label}
                      {item.note && <span className="ml-1.5 text-[10px] text-slate-300">({item.note})</span>}
                    </p>
                    <p className="text-sm font-semibold text-slate-800 truncate">{item.value}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Change Password */}
            <form onSubmit={changePassword} className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] space-y-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-600" /> Change Password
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
                          : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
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
        </div>
      ) : (
        /* ── EDIT MODE ── */
        <div className="max-w-2xl">
          <form onSubmit={saveProfile} className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Edit Profile</h3>
              <button type="button" onClick={cancelEdit} className="p-2 rounded-xl text-slate-400 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Avatar preview */}
            <div className="flex items-center gap-4">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt="Preview" className="w-16 h-16 rounded-2xl object-cover border-2 border-indigo-100" />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-xl font-extrabold flex items-center justify-center">
                  {initials}
                </div>
              )}
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Profile Picture URL (optional)</label>
                <input type="url" value={profile.avatar_url}
                  onChange={(e) => setProfile({ ...profile, avatar_url: e.target.value })}
                  placeholder="https://example.com/photo.jpg"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name <span className="text-rose-500">*</span></label>
              <input required value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20" />
            </div>

            {/* Read-only fields */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email <span className="text-xs font-normal text-slate-400">(read-only)</span></label>
                <input value={user.email} disabled
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Employee ID <span className="text-xs font-normal text-slate-400">(read-only)</span></label>
                <input value={user.roll_number || '—'} disabled
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed font-mono" />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                <input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Department <span className="text-xs font-normal text-slate-400">(admin-controlled)</span></label>
                <input value={user.department || ''} disabled
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Qualification / Designation</label>
              <input value={profile.qualification} onChange={(e) => setProfile({ ...profile, qualification: e.target.value })}
                placeholder="M.Tech Computer Science / Senior Lecturer"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20" />
            </div>

            <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
              <button type="submit" disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
                <Save className="w-4 h-4" /> {savingProfile ? 'Saving...' : 'Save Settings'}
              </button>
              <button type="button" onClick={cancelEdit}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
