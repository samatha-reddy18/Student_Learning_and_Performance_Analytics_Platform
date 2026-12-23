import React, { useCallback, useEffect, useState } from 'react';
import { UserPlus, Trash2 } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, Enrollment, User } from '../../types';
import { Badge, LoadingSpinner, PageHeader } from '../../components/ui';

export const ManageEnrollmentsPage: React.FC = () => {
  const { showToast } = useToast();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [courseFilter, setCourseFilter] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, cRes, sRes] = await Promise.all([
        api.get('/admin/enrollments', { params: courseFilter ? { course_id: courseFilter } : {} }),
        api.get('/courses'),
        api.get('/admin/users', { params: { role: 'STUDENT' } }),
      ]);
      setEnrollments(eRes.data.enrollments);
      setCourses(cRes.data.courses);
      setStudents(sRes.data.users);
      if (!selectedCourse && cRes.data.courses[0]) setSelectedCourse(String(cRes.data.courses[0].id));
      if (!selectedStudent && sRes.data.users[0]) setSelectedStudent(String(sRes.data.users[0].id));
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [courseFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/enrollments', {
        course_id: Number(selectedCourse),
        student_id: Number(selectedStudent),
      });
      showToast('Student enrolled successfully.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleUnenroll = async (id: number) => {
    if (!window.confirm('Unenroll this student from the course?')) return;
    try {
      await api.delete(`/admin/enrollments/${id}`);
      showToast('Student unenrolled.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Course Enrollments"
        subtitle="Students can strictly access only their enrolled courses, materials, and assessments."
      />

      <form
        onSubmit={handleEnroll}
        className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs mb-6 flex flex-col md:flex-row items-end gap-4"
      >
        <div className="flex-1 w-full">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Student</label>
          <select
            value={selectedStudent}
            onChange={(e) => setSelectedStudent(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} ({s.roll_number || s.email})
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1 w-full">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="w-full md:w-auto flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <UserPlus className="w-4 h-4" /> Enroll Student
        </button>
      </form>

      <div className="flex items-center justify-between mb-4">
        <p className="text-sm font-semibold text-slate-700">{enrollments.length} active enrollment(s)</p>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none"
        >
          <option value="">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Student</th>
                  <th className="px-5 py-3 font-semibold">Course</th>
                  <th className="px-5 py-3 font-semibold">Enrolled On</th>
                  <th className="px-5 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrollments.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{e.student_name}</p>
                      <p className="text-xs text-slate-500">{e.student_email} {e.roll_number ? `· ${e.roll_number}` : ''}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="indigo">{e.course_code}</Badge>
                      <span className="ml-2 text-slate-700">{e.course_title}</span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-500 text-xs">
                      {new Date(e.enrolled_at).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => handleUnenroll(e.id)}
                        className="p-2 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Unenroll"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
