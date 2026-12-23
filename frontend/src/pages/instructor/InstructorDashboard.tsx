import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Users,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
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

export const InstructorDashboard: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics/instructor/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <LoadingSpinner label="Loading instructor analytics..." />;
  if (!data) return null;

  const { summary, courses, topicPerformance, passFailDistribution, recentSubmissions, atRiskStudents } = data;

  return (
    <div>
      <PageHeader
        title="Instructor Dashboard"
        subtitle="Monitor class performance, approve AI questions, and identify students needing support."
        actions={
          <>
            <Link
              to="/instructor/ai-studio"
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white hover:opacity-95 shadow-sm"
            >
              <Sparkles className="w-4 h-4" /> AI Question Studio
            </Link>
            <Link
              to="/instructor/assessments"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Assessments
            </Link>
          </>
        }
      />

      {summary.pendingReviewQuestions > 0 && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-100 text-amber-700">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-amber-900">
                {summary.pendingReviewQuestions} AI-generated question(s) awaiting your review
              </p>
              <p className="text-xs text-amber-800">
                Business rule: AI questions must be approved before they can be published in assessments.
              </p>
            </div>
          </div>
          <Link
            to="/instructor/questions?status=PENDING_REVIEW"
            className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 shrink-0"
          >
            Review Now <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="My Courses" value={summary.totalCourses} subtitle={`${summary.totalAssessments} assessments`} icon={<BookOpen className="w-5 h-5" />} accent="indigo" />
        <StatCard title="Enrolled Students" value={summary.totalStudents} subtitle={`${summary.totalSubmissions} total submissions`} icon={<Users className="w-5 h-5" />} accent="sky" />
        <StatCard title="Class Avg Score" value={`${summary.averageScore}%`} subtitle={`Pass rate: ${summary.passRate}%`} icon={<TrendingUp className="w-5 h-5" />} accent="emerald" />
        <StatCard title="Pending AI Review" value={summary.pendingReviewQuestions} subtitle="Require approval to publish" icon={<Sparkles className="w-5 h-5" />} accent="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Topic-Wise Class Performance</h2>
          <p className="text-xs text-slate-500 mb-4">Lowest scoring topics appear first (red line = 50% threshold)</p>
          {topicPerformance.length === 0 ? (
            <p className="text-sm text-slate-400 py-14 text-center">No graded submissions yet.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicPerformance} margin={{ bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="topic" tick={{ fontSize: 11 }} angle={-15} textAnchor="end" interval={0} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val: any) => [`${val}%`, 'Avg Score']} />
                  <ReferenceLine y={50} stroke="#f43f5e" strokeDasharray="5 5" />
                  <Bar dataKey="avg_pct" radius={[8, 8, 0, 0]} maxBarSize={48}>
                    {topicPerformance.map((entry: any, idx: number) => (
                      <Cell key={idx} fill={entry.avg_pct < 50 ? '#ef4444' : entry.avg_pct < 75 ? '#f59e0b' : '#10b981'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Pass vs Fail Distribution</h2>
          <p className="text-xs text-slate-500 mb-2">Across all graded submissions</p>
          {summary.totalSubmissions === 0 ? (
            <p className="text-sm text-slate-400 py-14 text-center">No submissions yet.</p>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={passFailDistribution} dataKey="value" nameKey="name" innerRadius={58} outerRadius={86} paddingAngle={4}>
                    {passFailDistribution.map((entry: any, i: number) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex justify-center gap-6 text-xs font-semibold">
            {passFailDistribution.map((d: any) => (
              <div key={d.name} className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
                <span>{d.name}: {d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <AlertTriangle className="w-4.5 h-4.5 text-rose-500" />
            <h2 className="text-base font-bold text-slate-900">Students Scoring &lt; 50% in Topics</h2>
          </div>
          {atRiskStudents.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
              All students are currently above 50% mastery!
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {atRiskStudents.map((s: any) => (
                <div key={s.student_id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {s.student_name}{' '}
                      <span className="text-xs font-mono text-slate-400">{s.roll_number}</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Weak topics: {s.topics}</p>
                  </div>
                  <Badge variant="rose">Low: {s.lowest_topic_score}%</Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Submissions</h2>
            <Link to="/reports" className="text-xs font-semibold text-indigo-600 hover:underline">
              Full Report
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentSubmissions.slice(0, 6).map((sub: any) => (
              <Link
                key={sub.attempt_id}
                to={`/attempts/${sub.attempt_id}/result`}
                className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{sub.student_name}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {sub.course_code} · {sub.assessment_title}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={sub.passed ? 'emerald' : 'rose'}>
                    {sub.percentage}%
                  </Badge>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Assigned Courses */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {courses.map((c: any) => (
          <div key={c.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <Badge variant="indigo">{c.code}</Badge>
              {c.pending_questions > 0 && <Badge variant="amber">{c.pending_questions} pending AI</Badge>}
            </div>
            <h3 className="font-bold text-slate-900">{c.title}</h3>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500 tabular-nums">
              <span>{c.student_count} students · {c.assessment_count} exams</span>
              <span className="font-semibold text-slate-700">Avg: {c.avg_score}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
