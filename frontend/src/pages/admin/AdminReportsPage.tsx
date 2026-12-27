import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, User } from '../../types';
import { LoadingSpinner, PageHeader } from '../../components/ui';

const REPORT_TYPES = [
  { id: 'student-registration', label: 'Student Registration' },
  { id: 'instructor-details', label: 'Instructor Details' },
  { id: 'course-enrollment', label: 'Course Enrollment' },
  { id: 'student-performance', label: 'Course-wise Student Performance' },
  { id: 'assessment-performance', label: 'Assessment Performance' },
  { id: 'student-progress', label: 'Student Academic Progress' },
] as const;

export const AdminReportsPage: React.FC = () => {
  const { showToast } = useToast();
  const [reportType, setReportType] = useState<string>('student-performance');
  const [courses, setCourses] = useState<Course[]>([]);
  const [instructors, setInstructors] = useState<User[]>([]);
  const [students, setStudents] = useState<User[]>([]);

  const [courseId, setCourseId] = useState('');
  const [instructorId, setInstructorId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/courses'),
      api.get('/admin/users', { params: { role: 'INSTRUCTOR' } }),
      api.get('/admin/users', { params: { role: 'STUDENT' } }),
    ])
      .then(([cRes, iRes, sRes]) => {
        setCourses(cRes.data.courses);
        setInstructors(iRes.data.users);
        setStudents(sRes.data.users);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params: any = {};
    if (courseId) params.course_id = courseId;
    if (instructorId) params.instructor_id = instructorId;
    if (studentId) params.student_id = studentId;
    if (fromDate) params.from_date = fromDate;
    if (toDate) params.to_date = toDate;

    api
      .get(`/reports/${reportType}`, { params })
      .then((res) => setRows(res.data.rows || []))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [reportType, courseId, instructorId, studentId, fromDate, toDate, showToast]);

  const qs = new URLSearchParams();
  qs.set('format', 'csv');
  if (courseId) qs.set('course_id', courseId);
  if (instructorId) qs.set('instructor_id', instructorId);
  if (studentId) qs.set('student_id', studentId);
  if (fromDate) qs.set('from_date', fromDate);
  if (toDate) qs.set('to_date', toDate);
  const csvUrl = getDownloadUrl(`/reports/${reportType}?${qs.toString()}`);

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div>
      <PageHeader
        title="Reports Management"
        subtitle="Generate and export registration, enrollment, instructor, assessment, and academic progress reports."
        actions={
          <div className="flex items-center gap-2 no-print">
            <a href={csvUrl} className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">
              <Download className="w-4 h-4" /> Export CSV
            </a>
            <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Printer className="w-4 h-4" /> Print / PDF
            </button>
          </div>
        }
      />

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2 mb-5 no-print">
        {REPORT_TYPES.map((rt) => (
          <button
            key={rt.id}
            onClick={() => setReportType(rt.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              reportType === rt.id
                ? 'bg-[#2563eb] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {rt.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-3xl border border-slate-100 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 no-print">
        <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
          <option value="">All Courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
        </select>
        <select value={instructorId} onChange={(e) => setInstructorId(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
          <option value="">All Instructors</option>
          {instructors.map((i) => <option key={i.id} value={i.id}>{i.full_name}</option>)}
        </select>
        <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
          <option value="">All Students</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
        </select>
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-100 p-10 text-center text-sm text-slate-400">
          No records match the selected filters.
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 text-xs font-bold text-slate-600">
            Showing {rows.length} row(s)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#f8fbff] uppercase text-slate-500">
                <tr>
                  {columns.map((col) => (
                    <th key={col} className="px-4 py-3 font-semibold whitespace-nowrap">
                      {col.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {columns.map((col) => {
                      const val = row[col];
                      const display =
                        val === null || val === undefined
                          ? '-'
                          : col.endsWith('_at') && typeof val === 'string'
                          ? new Date(val).toLocaleDateString()
                          : String(val);
                      return (
                        <td key={col} className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                          {display}
                        </td>
                      );
                    })}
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
