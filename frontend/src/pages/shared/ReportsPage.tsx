import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course } from '../../types';
import { Badge, LoadingSpinner, PageHeader } from '../../components/ui';

export const ReportsPage: React.FC = () => {
  const { showToast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseFilter, setCourseFilter] = useState('');
  const [tab, setTab] = useState<'students' | 'topics'>('students');
  const [studentRows, setStudentRows] = useState<any[]>([]);
  const [topicRows, setTopicRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/courses').then((res) => setCourses(res.data.courses)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = courseFilter ? { course_id: courseFilter } : {};
    Promise.all([
      api.get('/reports/student-performance', { params }),
      api.get('/reports/topic-analytics', { params }),
    ])
      .then(([sRes, tRes]) => {
        setStudentRows(sRes.data.rows);
        setTopicRows(tRes.data.rows);
      })
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [courseFilter, showToast]);

  const csvUrl =
    tab === 'students'
      ? getDownloadUrl(`/reports/student-performance?format=csv${courseFilter ? `&course_id=${courseFilter}` : ''}`)
      : getDownloadUrl(`/reports/topic-analytics?format=csv${courseFilter ? `&course_id=${courseFilter}` : ''}`);

  return (
    <div>
      <PageHeader
        title="Performance Reports & CSV Export"
        subtitle="Download live PostgreSQL-backed academic performance and topic mastery reports."
        actions={
          <div className="flex items-center gap-2 no-print">
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
            >
              <option value="">All Courses</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
            </select>
            <a
              href={csvUrl}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Download className="w-4 h-4" /> Export CSV
            </a>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="w-4 h-4" /> Print
            </button>
          </div>
        }
      />

      <div className="flex gap-2 mb-5 no-print">
        <button
          onClick={() => setTab('students')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'students' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Student Performance ({studentRows.length})
        </button>
        <button
          onClick={() => setTab('topics')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'topics' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Topic-Wise Analytics ({topicRows.length})
        </button>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : tab === 'students' ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Student</th>
                  <th className="px-5 py-3 font-semibold">Course</th>
                  <th className="px-5 py-3 font-semibold">Assessment</th>
                  <th className="px-5 py-3 font-semibold text-right">Score</th>
                  <th className="px-5 py-3 font-semibold text-right">Result</th>
                  <th className="px-5 py-3 font-semibold">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentRows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900">{r.student_name}</p>
                      <p className="text-xs text-slate-400 font-mono">{r.roll_number || r.student_email}</p>
                    </td>
                    <td className="px-5 py-3"><Badge variant="indigo">{r.course_code}</Badge></td>
                    <td className="px-5 py-3 text-slate-700">{r.assessment_title}</td>
                    <td className="px-5 py-3 text-right tabular-nums font-medium">
                      {r.score_obtained}/{r.total_marks} ({r.percentage}%)
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Badge variant={r.result_status === 'PASS' ? 'emerald' : 'rose'}>{r.result_status}</Badge>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Course</th>
                  <th className="px-5 py-3 font-semibold">Topic</th>
                  <th className="px-5 py-3 font-semibold text-right">Responses</th>
                  <th className="px-5 py-3 font-semibold text-right">Correct</th>
                  <th className="px-5 py-3 font-semibold text-right">Marks</th>
                  <th className="px-5 py-3 font-semibold text-right">Avg %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topicRows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3"><Badge variant="indigo">{r.course_code}</Badge></td>
                    <td className="px-5 py-3 font-semibold text-slate-900">{r.topic}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{r.attempts_count}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{r.correct_count}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{r.earned_marks}/{r.total_marks}</td>
                    <td className="px-5 py-3 text-right">
                      <Badge variant={Number(r.avg_percentage) < 50 ? 'rose' : Number(r.avg_percentage) < 75 ? 'amber' : 'emerald'}>
                        {r.avg_percentage}%
                      </Badge>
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
