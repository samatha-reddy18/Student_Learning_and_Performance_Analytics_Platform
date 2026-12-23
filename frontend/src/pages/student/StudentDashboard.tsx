import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ClipboardCheck,
  TrendingUp,
  Lightbulb,
  ArrowRight,
  Clock,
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
  LineChart,
  Line,
} from 'recharts';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSpinner, PageHeader, StatCard } from '../../components/ui';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics/student/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <LoadingSpinner label="Loading your learning analytics..." />;
  if (!data) return null;

  const { summary, topicPerformance, scoreTrend, upcomingAssessments, recommendations } = data;

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.full_name?.split(' ')[0] || 'Student'}`}
        subtitle="Track your topic mastery, complete upcoming assessments, and follow personalized study recommendations."
        actions={
          <Link
            to="/student/assessments"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            View Assessments
          </Link>
        }
      />

      {recommendations.length > 0 && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-rose-100 text-rose-600 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-rose-900">
                {recommendations.length} personalized learning recommendation(s) available
              </p>
              <p className="text-xs text-rose-800 mt-0.5">
                Topics below 50% detected:{' '}
                <strong>{recommendations.map((r: any) => `${r.topic} (${r.score_pct}%)`).join(', ')}</strong>
              </p>
            </div>
          </div>
          <Link
            to="/student/recommendations"
            className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 shrink-0"
          >
            View Study Plan <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Enrolled Courses"
          value={summary.enrolledCourses}
          subtitle="Active semester courses"
          icon={<BookOpen className="w-5 h-5" />}
          accent="indigo"
        />
        <StatCard
          title="Completed Exams"
          value={summary.completedAssessments}
          subtitle={`${summary.pendingAssessments} pending`}
          icon={<ClipboardCheck className="w-5 h-5" />}
          accent="sky"
        />
        <StatCard
          title="Average Score"
          value={`${summary.averageScore}%`}
          subtitle={`Pass rate: ${summary.passRate}% (${summary.passedCount}/${summary.completedAssessments})`}
          icon={<TrendingUp className="w-5 h-5" />}
          accent="emerald"
        />
        <StatCard
          title="Topics < 50%"
          value={summary.weakTopicsCount}
          subtitle={summary.weakTopicsCount > 0 ? 'Needs focused revision' : 'All topics mastered!'}
          icon={<Lightbulb className="w-5 h-5" />}
          accent={summary.weakTopicsCount > 0 ? 'rose' : 'emerald'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Topic-Wise Performance</h2>
          <p className="text-xs text-slate-500 mb-4">Red bars fall below the 50% threshold and trigger recommendations</p>
          {topicPerformance.length === 0 ? (
            <p className="text-sm text-slate-400 py-14 text-center">Complete an assessment to view topic analytics.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicPerformance} margin={{ bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="topic" tick={{ fontSize: 11 }} angle={-15} textAnchor="end" interval={0} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val: any) => [`${val}%`, 'Score']} />
                  <ReferenceLine y={50} stroke="#f43f5e" strokeDasharray="5 5" />
                  <Bar dataKey="score_pct" radius={[8, 8, 0, 0]} maxBarSize={44}>
                    {topicPerformance.map((t: any, idx: number) => (
                      <Cell key={idx} fill={t.score_pct < 50 ? '#ef4444' : t.score_pct < 75 ? '#f59e0b' : '#10b981'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Assessment Score Trend</h2>
          <p className="text-xs text-slate-500 mb-4">Chronological progress across submitted exams</p>
          {scoreTrend.length === 0 ? (
            <p className="text-sm text-slate-400 py-14 text-center">No completed assessments yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="course_code" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val: any) => [`${val}%`, 'Score']} labelFormatter={(_, p) => p?.[0]?.payload?.assessment_title || ''} />
                  <ReferenceLine y={50} stroke="#f43f5e" strokeDasharray="5 5" />
                  <Line type="monotone" dataKey="percentage" stroke="#4f46e5" strokeWidth={3} dot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming / Active Assessments */}
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Available Assessments</h2>
            <Link to="/student/assessments" className="text-xs font-semibold text-indigo-600 hover:underline">View all</Link>
          </div>
          {upcomingAssessments.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">You’re all caught up on assessments!</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingAssessments.map((a: any) => (
                <div key={a.id} className="px-5 py-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="indigo">{a.course_code}</Badge>
                      {a.attempt_status === 'IN_PROGRESS' && <Badge variant="amber">In Progress</Badge>}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">{a.title}</p>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" /> {a.duration_minutes} mins · Pass {a.passing_marks_pct}%
                    </p>
                  </div>
                  <Link
                    to={`/student/assessments/${a.id}/take`}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold text-white shrink-0 ${
                      a.attempt_status === 'IN_PROGRESS'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-indigo-600 hover:bg-indigo-700'
                    }`}
                  >
                    {a.attempt_status === 'IN_PROGRESS' ? 'Resume' : 'Start'}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Personalized Recommendations Preview */}
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recommended Focus Areas</h2>
            <Link to="/student/recommendations" className="text-xs font-semibold text-indigo-600 hover:underline">See all</Link>
          </div>
          {recommendations.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">Great work! No weak topics below 50%.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recommendations.slice(0, 4).map((r: any) => (
                <div key={r.id} className="px-5 py-4">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={r.priority === 'CRITICAL' ? 'rose' : r.priority === 'HIGH' ? 'amber' : 'indigo'}>
                        {r.priority}
                      </Badge>
                      <span className="text-sm font-bold text-slate-900">{r.topic}</span>
                    </div>
                    <span className="text-xs font-bold text-rose-600 tabular-nums">{r.score_pct}%</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{r.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
