import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  BookOpen,
  ClipboardList,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  ArrowRight,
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
} from 'recharts';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSpinner, PageHeader, StatCard } from '../../components/ui';

export const AdminDashboard: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics/admin/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <LoadingSpinner label="Loading platform analytics..." />;
  if (!data) return null;

  const { summary, coursePerformance } = data;

  return (
    <div>
      <PageHeader
        title="Admin Control Center"
        subtitle="Platform-wide analytics calculated live from PostgreSQL database records."
        actions={
          <>
            <Link
              to="/admin/users"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Manage Users
            </Link>
            <Link
              to="/admin/courses"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Manage Courses
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Students / Instructors"
          value={`${summary.totalStudents} / ${summary.totalInstructors}`}
          subtitle={`${summary.totalAdmins} admin account(s)`}
          icon={<Users className="w-5 h-5" />}
          accent="indigo"
        />
        <StatCard
          title="Active Courses"
          value={summary.totalCourses}
          subtitle={`${summary.totalMaterials} learning materials`}
          icon={<BookOpen className="w-5 h-5" />}
          accent="sky"
        />
        <StatCard
          title="Pass Rate & Avg Score"
          value={`${summary.passRate}%`}
          subtitle={`Avg ${summary.averageScore}% across ${summary.totalAttempts} submissions`}
          icon={<TrendingUp className="w-5 h-5" />}
          accent="emerald"
        />
        <StatCard
          title="AI Review Queue"
          value={summary.pendingQuestions}
          subtitle={`${summary.aiQuestions} of ${summary.totalQuestions} questions AI-generated`}
          icon={<Sparkles className="w-5 h-5" />}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Average Score by Course</h2>
              <p className="text-xs text-slate-500">Dashed line indicates 50% mastery threshold</p>
            </div>
            <Link to="/reports" className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1">
              Export CSV <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={coursePerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                <Tooltip formatter={(val: any) => [`${val}%`, 'Avg Score']} />
                <ReferenceLine y={50} stroke="#f43f5e" strokeDasharray="5 5" />
                <Bar dataKey="avg_score" fill="#4f46e5" radius={[8, 8, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-4">Platform Health</h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                <div className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
                  <ClipboardList className="w-4 h-4 text-indigo-600" /> Published Assessments
                </div>
                <Badge variant="indigo">{summary.publishedAssessments} / {summary.totalAssessments}</Badge>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-amber-50/70">
                <div className="flex items-center gap-2.5 text-sm font-medium text-amber-900">
                  <Sparkles className="w-4 h-4 text-amber-600" /> Pending AI Approvals
                </div>
                <Badge variant="amber">{summary.pendingQuestions}</Badge>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-rose-50/70">
                <div className="flex items-center gap-2.5 text-sm font-medium text-rose-900">
                  <AlertTriangle className="w-4 h-4 text-rose-600" /> Active Recommendations
                </div>
                <Badge variant="rose">{summary.activeRecommendations}</Badge>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2">
            <Link
              to="/admin/enrollments"
              className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold py-2.5 text-center"
            >
              Enroll Students
            </Link>
            <Link
              to="/instructor/questions"
              className="rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold py-2.5 text-center"
            >
              Review AI Queue
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-6 bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Course Performance Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3 font-semibold">Course</th>
                <th className="px-6 py-3 font-semibold">Instructor</th>
                <th className="px-6 py-3 font-semibold text-right">Students</th>
                <th className="px-6 py-3 font-semibold text-right">Assessments</th>
                <th className="px-6 py-3 font-semibold text-right">Attempts</th>
                <th className="px-6 py-3 font-semibold text-right">Avg Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {coursePerformance.map((c: any) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3.5">
                    <span className="font-semibold text-slate-900">{c.code}</span>
                    <span className="text-slate-500 ml-2">{c.title}</span>
                  </td>
                  <td className="px-6 py-3.5 text-slate-600">{c.instructor_name || 'Unassigned'}</td>
                  <td className="px-6 py-3.5 text-right tabular-nums">{c.enrolled_students}</td>
                  <td className="px-6 py-3.5 text-right tabular-nums">{c.assessments_count}</td>
                  <td className="px-6 py-3.5 text-right tabular-nums">{c.attempts_count}</td>
                  <td className="px-6 py-3.5 text-right">
                    <Badge variant={c.avg_score >= 70 ? 'emerald' : c.avg_score >= 50 ? 'amber' : 'rose'}>
                      {c.avg_score}%
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
