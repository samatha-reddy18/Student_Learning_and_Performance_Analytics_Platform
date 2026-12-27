import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, CheckCircle2, AlertTriangle, BookOpen, Award } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSpinner, PageHeader, StatCard } from '../../components/ui';

export const AcademicProgressPage: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics/student/progress')
      .then((res) => setData(res.data))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <LoadingSpinner label="Loading academic progress..." />;
  if (!data) return null;

  const { summary, courses = [], topicPerformance = [], strongTopics = [], weakTopics = [], scoreTrend = [] } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Progress"
        subtitle="Calculated directly from your real assessment results and completed course topics."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Overall Progress"
          value={`${summary.overallProgressPct || 0}%`}
          subtitle="Topics + assessments combined"
          icon={<TrendingUp className="w-5 h-5" />}
          accent="indigo"
        />
        <StatCard
          title="Topic Completion"
          value={`${summary.topicCompletionPct || 0}%`}
          subtitle={`${summary.completedTopics || 0} of ${summary.totalTopics || 0} topics`}
          icon={<BookOpen className="w-5 h-5" />}
          accent="sky"
        />
        <StatCard
          title="Average Marks"
          value={`${summary.averageScore}%`}
          subtitle={`${summary.completedAssessments} submitted assessment(s)`}
          icon={<Award className="w-5 h-5" />}
          accent="emerald"
        />
        <StatCard
          title="Strong / Weak Topics"
          value={`${strongTopics.length} / ${weakTopics.length}`}
          subtitle="Threshold: 50%"
          icon={<AlertTriangle className="w-5 h-5" />}
          accent={weakTopics.length > 0 ? 'rose' : 'emerald'}
        />
      </div>

      {/* Course Completion Bars */}
      <section className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
        <h2 className="text-base font-bold text-slate-900 mb-4">Course-Wise Completion &amp; Topic Breakdown</h2>
        <div className="space-y-4">
          {courses.map((c: any) => (
            <div key={c.id} className="rounded-2xl bg-[#f8fbff] border border-slate-100 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="indigo">{c.code}</Badge>
                    <Link to={`/student/courses/${c.id}`} className="text-sm font-bold text-slate-900 hover:text-[#2563eb]">
                      {c.title}
                    </Link>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Instructor: {c.instructor_name || 'Faculty'} · {c.completed_assessments}/{c.total_assessments} exams done
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={c.avg_score > 50 ? 'emerald' : c.avg_score > 0 ? 'rose' : 'slate'}>
                    Avg Score: {c.avg_score}%
                  </Badge>
                  <Badge variant="sky">{c.topic_completion_pct}% Complete</Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 text-center">
                <div className="rounded-xl bg-white border border-slate-200/70 py-2">
                  <p className="text-sm font-extrabold text-slate-900 tabular-nums">{c.total_topics}</p>
                  <p className="text-[10px] font-semibold text-slate-500">Total Topics</p>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200/60 py-2">
                  <p className="text-sm font-extrabold text-emerald-700 tabular-nums">{c.completed_topics}</p>
                  <p className="text-[10px] font-semibold text-emerald-700">Completed</p>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200/60 py-2">
                  <p className="text-sm font-extrabold text-amber-700 tabular-nums">{c.in_progress_topics || 0}</p>
                  <p className="text-[10px] font-semibold text-amber-700">In Progress</p>
                </div>
                <div className="rounded-xl bg-slate-100 border border-slate-200/60 py-2">
                  <p className="text-sm font-extrabold text-slate-700 tabular-nums">{c.not_started_topics ?? Math.max(0, c.total_topics - c.completed_topics)}</p>
                  <p className="text-[10px] font-semibold text-slate-500">Not Started</p>
                </div>
              </div>

              <div className="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500"
                  style={{ width: `${Math.max(c.topic_completion_pct > 0 ? 3 : 0, c.topic_completion_pct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Performance Trends */}
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
          <h2 className="text-base font-bold text-slate-900 mb-1">Performance Trend</h2>
          <p className="text-xs text-slate-500 mb-4">Your assessment percentage over time</p>
          {scoreTrend.length === 0 ? (
            <p className="text-sm text-slate-400 py-14 text-center">Attempt assessments to view your trend.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="course_code" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val: any) => [`${val}%`, 'Score']} labelFormatter={(_, p) => p?.[0]?.payload?.assessment_title || ''} />
                  <ReferenceLine y={50} stroke="#f43f5e" strokeDasharray="5 5" />
                  <Line type="monotone" dataKey="percentage" stroke="#2563eb" strokeWidth={3} dot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Topic-Wise Scores */}
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
          <h2 className="text-base font-bold text-slate-900 mb-1">Topic-Wise Performance</h2>
          <p className="text-xs text-slate-500 mb-4">Red bars are &le;50% and trigger recommendations</p>
          {topicPerformance.length === 0 ? (
            <p className="text-sm text-slate-400 py-14 text-center">No topic-wise results yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicPerformance.slice(0, 10)} margin={{ bottom: 26 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="topic" tick={{ fontSize: 10 }} angle={-18} textAnchor="end" interval={0} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: any) => [`${val}%`, 'Score']} />
                  <ReferenceLine y={50} stroke="#f43f5e" strokeDasharray="5 5" />
                  <Bar dataKey="score_pct" radius={[8, 8, 0, 0]} maxBarSize={42}>
                    {topicPerformance.slice(0, 10).map((t: any, i: number) => (
                      <Cell key={i} fill={t.score_pct <= 50 ? '#ef4444' : t.score_pct < 75 ? '#f59e0b' : '#10b981'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Strong vs Weak Topics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
          <h2 className="text-base font-bold text-emerald-700 flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4.5 h-4.5" /> Strong Topics (&gt;50%)
          </h2>
          {strongTopics.length === 0 ? (
            <p className="text-xs text-slate-400">No strong topics recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {strongTopics.map((t: any, i: number) => (
                <div key={i} className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-3.5 py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{t.topic}</p>
                    <p className="text-[11px] text-slate-500">{t.course_code} · {t.correct_questions}/{t.total_questions} correct</p>
                  </div>
                  <Badge variant="emerald">{t.score_pct}%</Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
          <h2 className="text-base font-bold text-rose-600 flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4.5 h-4.5" /> Weak Topics (&le;50%)
          </h2>
          {weakTopics.length === 0 ? (
            <p className="text-xs text-emerald-600 font-semibold">Great work! No weak topics right now.</p>
          ) : (
            <div className="space-y-2">
              {weakTopics.map((t: any, i: number) => (
                <div key={i} className="flex items-center justify-between rounded-xl bg-rose-50/70 px-3.5 py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{t.topic}</p>
                    <p className="text-[11px] text-slate-500">{t.course_code} · {t.correct_questions}/{t.total_questions} correct</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="rose">{t.score_pct}%</Badge>
                    <Link to="/student/recommendations" className="text-xs font-bold text-[#2563eb] hover:underline">Study</Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
