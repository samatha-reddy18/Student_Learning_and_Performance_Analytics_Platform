import React, { useCallback, useEffect, useState } from 'react';
import { Link2, Trash2, CheckCircle2 } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { User } from '../../types';
import { Badge, LoadingSpinner, PageHeader } from '../../components/ui';

export const CourseAssignmentPage: React.FC = () => {
  const { showToast } = useToast();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [instructors, setInstructors] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedInstructor, setSelectedInstructor] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, iRes] = await Promise.all([
        api.get('/admin/assignments'),
        api.get('/admin/users', { params: { role: 'INSTRUCTOR' } }),
      ]);
      setAssignments(aRes.data.assignments);
      setInstructors(iRes.data.users);
      if (!selectedCourse && aRes.data.assignments[0]) {
        setSelectedCourse(String(aRes.data.assignments[0].course_id));
      }
      if (!selectedInstructor && iRes.data.users[0]) {
        setSelectedInstructor(String(iRes.data.users[0].id));
      }
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/assignments', {
        course_id: Number(selectedCourse),
        instructor_id: Number(selectedInstructor),
      });
      showToast('Instructor assigned to course!', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleUnassign = async (courseId: number, title: string) => {
    if (!window.confirm(`Remove instructor assignment from "${title}"?`)) return;
    try {
      await api.delete(`/admin/assignments/${courseId}`);
      showToast('Assignment removed.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Course Assignment Management"
        subtitle="Assign courses to instructors. Only assigned instructors can manage topics, materials, and assessments for a course."
      />

      <form
        onSubmit={handleAssign}
        className="bg-white rounded-3xl border border-slate-100 p-5 shadow-[0_8px_30px_rgb(15,23,42,0.04)] mb-6 flex flex-col md:flex-row items-end gap-4"
      >
        <div className="flex-1 w-full">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
          <select value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm">
            {assignments.map((a) => (
              <option key={a.course_id} value={a.course_id}>{a.course_code} — {a.course_title}</option>
            ))}
          </select>
        </div>
        <div className="flex-1 w-full">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Instructor</label>
          <select value={selectedInstructor} onChange={(e) => setSelectedInstructor(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm">
            {instructors.map((i) => (
              <option key={i.id} value={i.id}>{i.full_name} ({i.email})</option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="w-full md:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Link2 className="w-4 h-4" /> Assign Course
        </button>
      </form>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3 font-semibold">Course</th>
                  <th className="px-6 py-3 font-semibold">Assigned Instructor</th>
                  <th className="px-6 py-3 font-semibold text-center">Students / Topics / Exams</th>
                  <th className="px-6 py-3 font-semibold text-center">Status</th>
                  <th className="px-6 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((a) => (
                  <tr key={a.course_id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <Badge variant="indigo">{a.course_code}</Badge>
                      <span className="ml-2 font-semibold text-slate-900">{a.course_title}</span>
                    </td>
                    <td className="px-6 py-4">
                      {a.instructor_name ? (
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <div>
                            <p className="font-semibold text-slate-900">{a.instructor_name}</p>
                            <p className="text-[11px] text-slate-400">{a.instructor_email}</p>
                          </div>
                        </div>
                      ) : (
                        <Badge variant="amber">Unassigned</Badge>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center text-xs text-slate-600 tabular-nums">
                      {a.student_count} / {a.topic_count} / {a.assessment_count}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Badge variant={a.is_active ? 'emerald' : 'rose'}>{a.is_active ? 'Active' : 'Inactive'}</Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {a.instructor_id && (
                        <button
                          onClick={() => handleUnassign(a.course_id, a.course_title)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Remove assignment"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
