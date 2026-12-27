import React, { useCallback, useEffect, useState } from 'react';
import { Plus, BookOpen, Pencil, Trash2, Search, Eye, Power, Clock, Code2, Globe } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, User } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';

export const ManageCoursesPage: React.FC = () => {
  const { showToast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [instructors, setInstructors] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState<any>(null);

  const [form, setForm] = useState({
    code: '',
    title: '',
    description: '',
    category: 'Programming',
    duration: '8 Weeks',
    instructor_id: '' as string | number,
    is_active: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, uRes] = await Promise.all([
        api.get('/courses', { params: search ? { search } : {} }),
        api.get('/admin/users', { params: { role: 'INSTRUCTOR' } }),
      ]);
      setCourses(cRes.data.courses);
      setInstructors(uRes.data.users);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 180);
    return () => clearTimeout(t);
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: '',
      title: '',
      description: '',
      category: 'Computer Science',
      duration: '8 Weeks',
      instructor_id: instructors[0]?.id || '',
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (c: Course) => {
    setEditing(c);
    setForm({
      code: c.code,
      title: c.title,
      description: c.description,
      category: c.category,
      duration: c.duration || '8 Weeks',
      instructor_id: c.instructor_id || '',
      is_active: c.is_active,
    });
    setModalOpen(true);
  };

  const openDetail = async (c: Course) => {
    setDetailOpen(true);
    setDetailData(null);
    try {
      const res = await api.get(`/courses/${c.id}`);
      setDetailData(res.data);
    } catch (err) {
      showToast(getApiError(err), 'error');
      setDetailOpen(false);
    }
  };

  const toggleActive = async (c: Course) => {
    try {
      await api.put(`/courses/${c.id}`, { is_active: !c.is_active });
      showToast(c.is_active ? 'Course deactivated.' : 'Course activated.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        instructor_id: form.instructor_id ? Number(form.instructor_id) : null,
      };
      if (editing) {
        await api.put(`/courses/${editing.id}`, payload);
        showToast('Course updated.', 'success');
      } else {
        await api.post('/courses', payload);
        showToast('Course created.', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleDelete = async (c: Course) => {
    if (!window.confirm(`Delete course "${c.code} - ${c.title}"? This removes all linked data.`)) return;
    try {
      await api.delete(`/courses/${c.id}`);
      showToast('Course deleted.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Course Management"
        subtitle="Create courses, set durations, assign instructors, and inspect enrolled students and topics."
        actions={
          <button
            onClick={openCreate}
            className="flex items-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Create Course
          </button>
        }
      />

      <div className="relative max-w-md mb-6">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search courses by code or name..."
          className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-400"
        />
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : courses.length === 0 ? (
        <EmptyState icon={<BookOpen className="w-6 h-6" />} title="No courses found" description="Create your first course." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {courses.map((c) => {
            const isJava = c.code === 'JAVA101';
            const isWeb = c.code === 'WEB101';
            return (
              <div
                key={c.id}
                className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-[0_8px_30px_rgb(15,23,42,0.04)] flex flex-col justify-between"
              >
                {/* Visual Course Banner */}
                <div
                  className={`h-24 px-6 flex items-center justify-between text-white ${
                    isJava
                      ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500'
                      : isWeb
                      ? 'bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600'
                      : 'bg-gradient-to-r from-indigo-600 to-violet-600'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider opacity-85">{c.code}</p>
                    <h3 className="text-lg font-extrabold leading-tight">{c.title}</h3>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center shrink-0">
                    {isJava ? <Code2 className="w-6 h-6" /> : isWeb ? <Globe className="w-6 h-6" /> : <BookOpen className="w-6 h-6" />}
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Badge variant={c.is_active ? 'emerald' : 'rose'}>
                          {c.is_active ? 'Active course' : 'Inactive'}
                        </Badge>
                        <Badge variant="slate">
                          <Clock className="w-3 h-3" /> {c.duration || '8 Weeks'}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => openDetail(c)} className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#2563eb]" title="View students & topics"><Eye className="w-4 h-4" /></button>
                        <button onClick={() => toggleActive(c)} className={`p-1.5 rounded-lg ${c.is_active ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`} title={c.is_active ? 'Deactivate' : 'Activate'}><Power className="w-4 h-4" /></button>
                        <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#2563eb]" title="Edit"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => handleDelete(c)} className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600" title="Delete"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{c.description}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>Instructor: <strong className="text-slate-800">{c.instructor_name || 'Unassigned'}</strong></span>
                    <span className="tabular-nums">
                      {c.student_count} students · {c.topic_count || 0} topics · {c.assessment_count} exams
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Course Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Course' : 'Create Course'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course ID / Code</label>
              <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="JAVA101" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Duration</label>
              <input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="8 Weeks" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Course Name</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Instructor</label>
            <select value={form.instructor_id} onChange={(e) => setForm({ ...form, instructor_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="">-- Unassigned --</option>
              {instructors.map((i) => <option key={i.id} value={i.id}>{i.full_name} ({i.email})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Course active
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">Cancel</button>
            <button type="submit" className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white">Save</button>
          </div>
        </form>
      </Modal>

      {/* Monitor Course Activity Modal (Read-only Topics & Enrolled Students) */}
      <Modal open={detailOpen} onClose={() => setDetailOpen(false)} title="Course Overview & Activity" size="xl">
        {!detailData ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">{detailData.course.code}: {detailData.course.title}</h3>
              <p className="text-xs text-slate-500 mt-0.5">Instructor: {detailData.course.instructor_name || 'Unassigned'} · {detailData.course.duration || '8 Weeks'}</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Enrolled Students ({detailData.enrolledStudents.length})</h4>
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {detailData.enrolledStudents.map((s: any) => (
                    <div key={s.id} className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                      <p className="font-semibold text-slate-900">{s.full_name}</p>
                      <p className="text-slate-400">{s.roll_number || s.email}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Topics Managed by Instructor ({detailData.topics?.length || 0})</h4>
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {(detailData.topics || []).map((t: any) => (
                    <div key={t.id} className="rounded-xl bg-[#f8fbff] px-3 py-2 text-xs flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-slate-800">{t.title}</span>
                      <Badge variant={t.is_published ? 'emerald' : 'amber'}>{t.is_published ? 'Pub' : 'Draft'}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
