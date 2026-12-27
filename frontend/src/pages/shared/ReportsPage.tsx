import React, { useEffect, useState } from 'react';
import {
  Download,
  Printer,
  TrendingUp,
  CheckCircle2,
  XCircle,
  Activity,
  Award,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course } from '../../types';
import { Badge, LoadingSpinner, PageHeader, StatCard } from '../../components/ui';

export const ReportsPage: React.FC = () => {
  const { showToast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseFilter, setCourseFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/courses').then((res) => setCourses(res.data.courses)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params: any = {};
    if (courseFilter) params.course_id = courseFilter;
    if (fromDate) params.from_date = fromDate;
    if (toDate) params.to_date = toDate;

    api
      .get('/analytics/instructor/reports', { params })
      .then((res) => setData(res.data))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [courseFilter, fromDate, toDate, showToast]);

  const qs = new URLSearchParams();
  qs.set('format', 'csv');
  if (courseFilter) qs.set('course_id', courseFilter);
  if (fromDate) qs.set('from_date', fromDate);
  if (toDate) qs.set('to_date', toDate);

  const studentCsvUrl = getDownloadUrl(`/reports/student-performance?${qs.toString()}`);
  const topicCsvUrl = getDownloadUrl(`/reports/topic-analytics?${qs.toString()}`);

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Comprehensive performance KPIs, charts, date-range filters, and CSV exports from live database records."
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <a
              href={studentCsvUrl}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Download className="w-3.5 h-3.5" /> Students CSV
            </a>
            <a
              href={topicCsvUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" /> Topics CSV
            </a>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
        }
      />

      {/* Course + Date Range Filter Bar */}
      <div className="bg-white rounded-3xl border border-slate-100 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] mb-6 grid grid-cols-1 md:grid-cols-3 gap-3 no-print">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Course</label>
          <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="">All Courses</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">From Date</label>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">To Date</label>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Aggregating report analytics..." />
      ) : !data ? null : (
        <div className="space-y-6">
          {/* KPI Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Average Student Marks"
              value={`${data.summary.averagePercentage}%`}
              subtitle={`Mean score: ${data.summary.averageMarks} marks (${data.summary.totalAttempts} attempts)`}
              icon={<TrendingUp className="w-5 h-5" />}
              accent="indigo"
            />
            <StatCard
              title="Pass / Fail Rate"
              value={`${data.summary.passPercentage}% / ${data.summary.failPercentage}%`}
              subtitle="Overall pass vs failure %"
              icon={data.summary.passPercentage >= 50 ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
              accent="emerald"
            />
            <StatCard
              title="Completion Rate"
              value={`${data.summary.completionRate}%`}
              subtitle="Submitted vs enrolled assessments"
              icon={<Activity className="w-5 h-5" />}
              accent="sky"
            />
            <StatCard
              title="Highest / Lowest"
              value={`${data.summary.highestScore}% / ${data.summary.lowestScore}%`}
              subtitle="Score spread across submissions"
              icon={<Award className="w-5 h-5" />}
              accent="amber"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Course-wise Performance */}
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
              <h2 className="text-base font-bold text-slate-900 mb-1">Course-Wise Performance</h2>
              <p className="text-xs text-slate-500 mb-4">Average percentage score per course</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.courseWise}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="course_code" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(val: any) => [`${val}%`, 'Avg Score']} />
                    <ReferenceLine y={50} stroke="#f43f5e" strokeDasharray="5 5" />
                    <Bar dataKey="avg_pct" fill="#2563eb" radius={[8, 8, 0, 0]} maxBarSize={52} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Topic-wise Performance */}
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
              <h2 className="text-base font-bold text-slate-900 mb-1">Topic-Wise Performance</h2>
              <p className="text-xs text-slate-500 mb-4">Lowest scoring topics shown first</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.topicWise.slice(0, 10)} margin={{ bottom: 28 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="topic" tick={{ fontSize: 10 }} angle={-18} textAnchor="end" interval={0} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(val: any) => [`${val}%`, 'Avg Score']} />
                    <ReferenceLine y={50} stroke="#f43f5e" strokeDasharray="5 5" />
                    <Bar dataKey="avg_pct" radius={[8, 8, 0, 0]} maxBarSize={40}>
                      {data.topicWise.slice(0, 10).map((t: any, i: number) => (
                        <Cell key={i} fill={t.avg_pct < 50 ? '#ef4444' : t.avg_pct < 75 ? '#f59e0b' : '#10b981'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Students Who Need Improvement */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
              <AlertTriangle className="w-4.5 h-4.5 text-rose-500" />
              <h2 className="text-base font-bold text-slate-900">Students Who Need Improvement (&lt;60% Avg)</h2>
            </div>
            {data.needsImprovement.length === 0 ? (
              <p className="p-8 text-center text-sm text-emerald-600 font-semibold">
                Great work! All students are averaging 60% or above for this filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Student</th>
                      <th className="px-6 py-3 font-semibold">Course</th>
                      <th className="px-6 py-3 font-semibold text-right">Attempts</th>
                      <th className="px-6 py-3 font-semibold text-right">Average Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.needsImprovement.map((st: any, i: number) => (
                      <tr key={i} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3">
                          <span className="font-semibold text-slate-900">{st.student_name}</span>
                          <span className="ml-2 text-xs font-mono text-slate-400">{st.roll_number}</span>
                        </td>
                        <td className="px-6 py-3"><Badge variant="indigo">{st.course_code}</Badge></td>
                        <td className="px-6 py-3 text-right tabular-nums">{st.attempts_count}</td>
                        <td className="px-6 py-3 text-right">
                          <Badge variant={st.avg_pct < 50 ? 'rose' : 'amber'}>{st.avg_pct}%</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
