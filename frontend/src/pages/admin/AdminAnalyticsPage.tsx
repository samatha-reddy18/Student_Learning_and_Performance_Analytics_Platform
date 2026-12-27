import React, { useEffect, useState } from 'react';
import {
  Users,
  TrendingUp,
  CheckCircle2,
  Activity,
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
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSpinner, PageHeader, StatCard } from '../../components/ui';

export const AdminAnalyticsPage: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics/admin/analytics')
      .then((res) => setData(res.data))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <LoadingSpinner label="Computing platform-wide analytics..." />;
  if (!data) return null;

  const { summary, studentsAttemptedCount, courseWise = [], instructorPerformance = [], studentProgress = [], needsImprovement = [] } = data;
  const passFailData = [
    { name: 'Passed', value: summary.passPercentage, color: '#10b981' },
    { name: 'Failed', value: summary.failPercentage, color: '#ef4444' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance Monitoring & Analytics"
        subtitle="Platform-wide academic KPIs calculated live from PostgreSQL records across students, courses, and instructors."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Students Attempted"
          value={studentsAttemptedCount}
          subtitle={`${summary.totalAttempts} total submission(s)`}
          icon={<Users className="w-5 h-5" />}
          accent="indigo"
        />
        <StatCard
          title="Overall Avg Marks"
          value={`${summary.averagePercentage}%`}
          subtitle={`Mean score: ${summary.averageMarks} marks`}
          icon={<TrendingUp className="w-5 h-5" />}
          accent="sky"
        />
        <StatCard
          title="Pass / Fail Rate"
          value={`${summary.passPercentage}% / ${summary.failPercentage}%`}
          subtitle="Platform-wide ratio"
          icon={<CheckCircle2 className="w-5 h-5" />}
          accent="emerald"
        />
        <StatCard
          title="Completion Rate"
          value={`${summary.completionRate}%`}
          subtitle="Published assessments completed"
          icon={<Activity className="w-5 h-5" />}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
          <h2 className="text-base font-bold text-slate-900 mb-1">Course-Wise Performance</h2>
          <p className="text-xs text-slate-500 mb-4">Average score percentage by course</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courseWise}>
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

        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
          <h2 className="text-base font-bold text-slate-900 mb-2">Pass vs Fail Percentage</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={passFailData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={3}>
                  {passFailData.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip formatter={(val: any) => [`${val}%`, '']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-6 text-xs font-bold">
            <span className="text-emerald-600">Pass: {summary.passPercentage}%</span>
            <span className="text-rose-600">Fail: {summary.failPercentage}%</span>
          </div>
        </div>
      </div>

      {/* Instructor-Wise Course Performance */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Instructor-Wise Course Performance</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3 font-semibold">Instructor</th>
                <th className="px-6 py-3 font-semibold text-right">Courses</th>
                <th className="px-6 py-3 font-semibold text-right">Students</th>
                <th className="px-6 py-3 font-semibold text-right">Attempts</th>
                <th className="px-6 py-3 font-semibold text-right">Avg Score</th>
                <th className="px-6 py-3 font-semibold text-right">Pass Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {instructorPerformance.map((ins: any) => (
                <tr key={ins.instructor_id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3">
                    <p className="font-semibold text-slate-900">{ins.instructor_name}</p>
                    <p className="text-[11px] text-slate-400">{ins.email}</p>
                  </td>
                  <td className="px-6 py-3 text-right tabular-nums">{ins.course_count}</td>
                  <td className="px-6 py-3 text-right tabular-nums">{ins.student_count}</td>
                  <td className="px-6 py-3 text-right tabular-nums">{ins.attempts_count}</td>
                  <td className="px-6 py-3 text-right"><Badge variant={ins.avg_score >= 50 ? 'emerald' : 'rose'}>{ins.avg_score}%</Badge></td>
                  <td className="px-6 py-3 text-right font-bold tabular-nums">{ins.pass_rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Student Progress & Students Requiring Improvement */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Student Academic Progress</h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {studentProgress.map((s: any) => (
              <div key={s.id} className="px-6 py-3">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-bold text-slate-900">{s.full_name} <span className="text-slate-400 font-mono">{s.roll_number}</span></span>
                  <span className="font-semibold text-[#2563eb]">{s.avg_score}% avg · {s.topic_pct}% topics</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-blue-500 to-emerald-500 rounded-full" style={{ width: `${Math.max(2, s.topic_pct)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
            <AlertTriangle className="w-4.5 h-4.5 text-rose-500" />
            <h2 className="text-base font-bold text-slate-900">Students Requiring Improvement</h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {needsImprovement.length === 0 ? (
              <p className="p-6 text-center text-xs text-emerald-600 font-semibold">All students above 60% average!</p>
            ) : (
              needsImprovement.map((n: any, idx: number) => (
                <div key={idx} className="px-6 py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{n.student_name}</p>
                    <p className="text-slate-400">{n.course_code} · {n.attempts_count} attempt(s)</p>
                  </div>
                  <Badge variant={n.avg_pct < 50 ? 'rose' : 'amber'}>{n.avg_pct}%</Badge>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
