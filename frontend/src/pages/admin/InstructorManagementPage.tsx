import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Eye, EyeOff, Power, GraduationCap } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { User } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';

export const InstructorManagementPage: React.FC = () => {
  const { showToast } = useToast();
  const [instructors, setInstructors] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileData, setProfileData] = useState<any>(null);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    roll_number: '',
    phone: '',
    qualification: '',
    department: 'Computer Science',
    is_active: true,
  });

  const loadInstructors = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { role: 'INSTRUCTOR' };
      if (search.trim()) params.search = search.trim();
      const res = await api.get('/admin/users', { params });
      setInstructors(res.data.users);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadInstructors, 180);
    return () => clearTimeout(t);
  }, [loadInstructors]);

  const openCreate = () => {
    setEditing(null);
    setShowPassword(false);
    setForm({ full_name: '', email: '', password: '', roll_number: '', phone: '', qualification: '', department: 'Computer Science', is_active: true });
    setModalOpen(true);
  };

  const openEdit = (i: User) => {
    setEditing(i);
    setShowPassword(false);
    setForm({
      full_name: i.full_name,
      email: i.email,
      password: '',
      roll_number: i.roll_number || '',
      phone: i.phone || '',
      qualification: i.qualification || '',
      department: i.department || 'Computer Science',
      is_active: i.is_active,
    });
    setModalOpen(true);
  };

  const openProfile = async (i: User) => {
    setProfileOpen(true);
    setProfileData(null);
    try {
      const res = await api.get(`/admin/instructors/${i.id}/profile`);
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
          qualification: form.qualification || null,
          department: form.department,
          is_active: form.is_active,
        };
        if (form.password) payload.password = form.password;
        await api.put(`/admin/users/${editing.id}`, payload);
        showToast('Instructor updated.', 'success');
      } else {
        await api.post('/admin/users', { ...form, role: 'INSTRUCTOR' });
        showToast('Instructor added.', 'success');
      }
      setModalOpen(false);
      loadInstructors();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const toggleActive = async (i: User) => {
    try {
      await api.put(`/admin/users/${i.id}`, { is_active: !i.is_active });
      showToast(i.is_active ? 'Instructor deactivated.' : 'Instructor activated.', 'success');
      loadInstructors();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleDelete = async (i: User) => {
    if (!window.confirm(`Delete instructor "${i.full_name}"? Assigned courses will become unassigned.`)) return;
    try {
      await api.delete(`/admin/users/${i.id}`);
      showToast('Instructor deleted.', 'success');
      loadInstructors();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Instructor Management"
        subtitle="Manage instructor accounts, qualifications, contact details, and view assigned courses."
        actions={
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Add Instructor
          </button>
        }
      />

      <div className="relative max-w-md mb-6">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search instructors by name, email, or ID..."
          className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-400"
        />
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : instructors.length === 0 ? (
        <EmptyState icon={<GraduationCap className="w-6 h-6" />} title="No instructors found" description="Add an instructor to assign courses." />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Instructor</th>
                  <th className="px-5 py-3 font-semibold">Qualification &amp; Phone</th>
                  <th className="px-5 py-3 font-semibold">Assigned Courses</th>
                  <th className="px-5 py-3 font-semibold text-center">Status</th>
                  <th className="px-5 py-3 font-semibold">Joined</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {instructors.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{i.full_name}</p>
                      <p className="text-[11px] text-slate-500">{i.roll_number || '-'} · {i.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <p className="text-slate-700 font-medium">{i.qualification || 'Faculty'}</p>
                      <p className="text-slate-400">{i.phone || '-'}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">
                      <Badge variant="violet">{i.teaching_courses_count || 0}</Badge>
                      <span className="ml-2">{i.assigned_course_titles || 'Unassigned'}</span>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <Badge variant={i.is_active ? 'emerald' : 'rose'}>{i.is_active ? 'Active' : 'Inactive'}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {i.created_at ? new Date(i.created_at).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
        <button onClick={() => openProfile(i)} className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#2563eb]" title="View Profile"><Eye className="w-4 h-4" /></button>
                        <button onClick={() => toggleActive(i)} className={`p-1.5 rounded-lg ${i.is_active ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`} title={i.is_active ? 'Deactivate' : 'Activate'}><Power className="w-4 h-4" /></button>
                        <button onClick={() => openEdit(i)} className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#2563eb]" title="Edit"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => handleDelete(i)} className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600" title="Delete"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Instructor' : 'Add Instructor'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Instructor ID</label>
              <input value={form.roll_number} onChange={(e) => setForm({ ...form, roll_number: e.target.value })} placeholder="INS-105" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input type="email" required disabled={Boolean(editing)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98765 11111" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Qualification / Designation</label>
            <input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} placeholder="M.Tech Computer Science / Senior Lecturer" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password {editing && <span className="font-normal text-slate-400">(optional)</span>}</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required={!editing}
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 pr-10 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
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

      <Modal open={profileOpen} onClose={() => setProfileOpen(false)} title="Instructor Profile" size="lg">
        {!profileData ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#f8fbff] border border-slate-200/70 p-4">
              <h3 className="text-lg font-extrabold text-slate-900">{profileData.instructor.full_name}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {profileData.instructor.qualification || 'Faculty'} · {profileData.instructor.email} · {profileData.instructor.phone || 'No phone'}
              </p>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Assigned Courses ({profileData.courses.length})</h4>
              <div className="space-y-2">
                {profileData.courses.length === 0 ? (
                  <p className="text-xs text-slate-400">No courses assigned yet.</p>
                ) : (
                  profileData.courses.map((c: any) => (
                    <div key={c.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-[#2563eb] mr-1.5">{c.code}</span>
                        <span className="font-semibold text-slate-900">{c.title}</span>
                        <p className="text-[11px] text-slate-400">{c.student_count} students · {c.topic_count} topics · {c.assessment_count} assessments</p>
                      </div>
                      <Badge variant="emerald">Avg {c.avg_score}%</Badge>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
