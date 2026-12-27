import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Eye, Power, Users } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, User } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';

export const StudentManagementPage: React.FC = () => {
  const { showToast } = useToast();
  const [students, setStudents] = useState<User[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [profileData, setProfileData] = useState<any>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    roll_number: '',
    phone: '',
    department: 'Computer Science',
    is_active: true,
  });

  useEffect(() => {
    api.get('/courses').then((res) => setCourses(res.data.courses)).catch(() => {});
  }, []);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { role: 'STUDENT' };
      if (search.trim()) params.search = search.trim();
      if (courseFilter) params.course_id = courseFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      const res = await api.get('/admin/users', { params });
      setStudents(res.data.users);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, courseFilter, statusFilter, showToast]);

  useEffect(() => {
    const t = setTimeout(loadStudents, 180);
    return () => clearTimeout(t);
  }, [loadStudents]);

  const openCreate = () => {
    setEditing(null);
    setForm({ full_name: '', email: '', password: '', roll_number: '', phone: '', department: 'Computer Science', is_active: true });
    setModalOpen(true);
  };

  const openEdit = (s: User) => {
    setEditing(s);
    setForm({
      full_name: s.full_name,
      email: s.email,
      password: '',
      roll_number: s.roll_number || '',
      phone: s.phone || '',
      department: s.department || 'Computer Science',
      is_active: s.is_active,
    });
    setModalOpen(true);
  };

  const openProfile = async (s: User) => {
    setProfileOpen(true);
    setProfileData(null);
    try {
      const res = await api.get(`/admin/students/${s.id}/profile`);
      setProfileData(res.data);
    } catch (err) {
      showToast(getApiError(err), 'error');
      setProfileOpen(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        const payload: any = {
          full_name: form.full_name,
          roll_number: form.roll_number || null,
          phone: form.phone || null,
          department: form.department,
          is_active: form.is_active,
        };
        if (form.password) payload.password = form.password;
        await api.put(`/admin/users/${editing.id}`, payload);
        showToast('Student updated.', 'success');
      } else {
        await api.post('/admin/users', { ...form, role: 'STUDENT' });
        showToast('Student account created.', 'success');
      }
      setModalOpen(false);
      loadStudents();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const toggleActive = async (s: User) => {
    try {
      await api.put(`/admin/users/${s.id}`, { is_active: !s.is_active });
      showToast(s.is_active ? 'Student deactivated.' : 'Student activated.', 'success');
      loadStudents();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleDelete = async (s: User) => {
    if (!window.confirm(`Delete student "${s.full_name}"?`)) return;
    try {
      await api.delete(`/admin/users/${s.id}`);
      showToast('Student deleted.', 'success');
      loadStudents();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Student Management"
        subtitle="Add, edit, activate/deactivate, filter, and view academic progress for every student."
        actions={
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Add Student
          </button>
        }
      />

      <div className="bg-white rounded-3xl border border-slate-100 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] mb-6 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or student ID..."
            className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-400"
          />
        </div>
        <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
          <option value="">All Courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : students.length === 0 ? (
        <EmptyState icon={<Users className="w-6 h-6" />} title="No students found" description="Add a student or clear your filters." />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Student</th>
                  <th className="px-5 py-3 font-semibold">Department</th>
                  <th className="px-5 py-3 font-semibold">Phone</th>
                  <th className="px-5 py-3 font-semibold">Enrolled Courses</th>
                  <th className="px-5 py-3 font-semibold text-right">Avg Score</th>
                  <th className="px-5 py-3 font-semibold text-center">Status</th>
                  <th className="px-5 py-3 font-semibold">Registered</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{s.full_name}</p>
                      <p className="text-[11px] text-slate-500">{s.roll_number || '-'} · {s.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="sky">{s.department || 'Other'}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{s.phone || '-'}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">
                      {s.enrolled_course_codes || <span className="text-slate-400">None</span>}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums font-bold">
                      <Badge variant={(s.avg_score || 0) >= 50 ? 'emerald' : 'rose'}>{s.avg_score || 0}%</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <Badge variant={s.is_active ? 'emerald' : 'rose'}>{s.is_active ? 'Active' : 'Inactive'}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {s.created_at ? new Date(s.created_at).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => openProfile(s)} className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#2563eb]" title="View Profile & Progress"><Eye className="w-4 h-4" /></button>
                        <button onClick={() => toggleActive(s)} className={`p-1.5 rounded-lg ${s.is_active ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`} title={s.is_active ? 'Deactivate' : 'Activate'}><Power className="w-4 h-4" /></button>
                        <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#2563eb]" title="Edit"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => handleDelete(s)} className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600" title="Delete"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Student' : 'Add New Student'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Student ID / Roll Number</label>
              <input value={form.roll_number} onChange={(e) => setForm({ ...form, roll_number: e.target.value })} placeholder="CS2026-010" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input type="email" required disabled={Boolean(editing)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98765 43210" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password {editing && <span className="font-normal text-slate-400">(optional)</span>}</label>
              <input type="password" required={!editing} minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="CSE">CSE</option>
                <option value="IT">IT</option>
                <option value="AIML">AIML</option>
                <option value="Other">Other</option>
                {form.department && !['CSE', 'IT', 'AIML', 'Other'].includes(form.department) && (
                  <option value={form.department}>{form.department}</option>
                )}
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Account active
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">Cancel</button>
            <button type="submit" className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white">Save</button>
          </div>
        </form>
      </Modal>

      {/* Student Profile & Academic Progress Modal */}
      <Modal open={profileOpen} onClose={() => setProfileOpen(false)} title="Student Profile & Academic Progress" size="xl">
        {!profileData ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#f8fbff] border border-slate-200/70 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">{profileData.student.full_name}</h3>
                <p className="text-xs text-slate-500">
                  {profileData.student.roll_number} · {profileData.student.email} · {profileData.student.phone || 'No phone'}
                </p>
              </div>
              <Badge variant="indigo">Overall Progress: {profileData.progress.summary.overallProgressPct}%</Badge>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Enrolled Courses &amp; Progress</h4>
              <div className="space-y-2">
                {profileData.progress.courses.map((c: any) => (
                  <div key={c.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-[#2563eb] mr-1.5">{c.code}</span>
                      <span className="font-semibold text-slate-900">{c.title}</span>
                      <p className="text-[11px] text-slate-400">{c.completed_topics}/{c.total_topics} topics · {c.completed_assessments}/{c.total_assessments} exams</p>
                    </div>
                    <Badge variant={c.avg_score >= 50 ? 'emerald' : 'rose'}>Avg: {c.avg_score}%</Badge>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Assessment History ({profileData.attempts.length})</h4>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {profileData.attempts.map((a: any) => (
                  <div key={a.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                    <span><strong>{a.course_code}</strong> · {a.assessment_title}</span>
                    <Badge variant={a.passed ? 'emerald' : 'rose'}>{a.percentage}% ({a.score_obtained}/{a.total_marks})</Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
