import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, TrendingUp, Users, Search } from 'lucide-react';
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
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Assessment, Course } from '../../types';
import { Badge, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';

export const StudentPerformancePage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [courses, setCourses] = useState<Course[]>([]);
  const [rosterAll, setRosterAll] = useState<any[]>([]);
  const [rosterSearch, setRosterSearch] = useState('');
  const [assessments, setAssessments] = useState<Assessment[]>([]);

  const [courseFilter, setCourseFilter] = useState(searchParams.get('course_id') || '');
  const [studentFilter, setStudentFilter] = useState(searchParams.get('student_id') || '');
  const [assessmentFilter, setAssessmentFilter] = useState(searchParams.get('assessment_id') || '');

  const [rows, setRows] = useState<any[]>([]);
  const [topicStruggles, setTopicStruggles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/courses'),
      api.get('/analytics/instructor/students'),
      api.get('/assessments'),
    ])
      .then(([cRes, stRes, aRes]) => {
        setCourses(cRes.data.courses);
        setRosterAll(stRes.data.students || []);
        setAssessments(aRes.data.assessments);
      })
      .catch(() => {});
  }, []);

  // Unique students enrolled in the instructor's related courses (filtered by course if chosen)
  const uniqueStudents = Array.from(
    new Map(
      rosterAll
        .filter((s) => !courseFilter || String(s.course_id) === String(courseFilter))
        .map((s) => [s.student_id, s])
    ).values()
  );

  const filteredRoster = rosterAll.filter((s) => {
    if (courseFilter && String(s.course_id) !== String(courseFilter)) return false;
    if (studentFilter && String(s.student_id) !== String(studentFilter)) return false;
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.student_name?.toLowerCase().includes(q) ||
      s.student_email?.toLowerCase().includes(q) ||
      s.roll_number?.toLowerCase().includes(q) ||
      s.department?.toLowerCase().includes(q) ||
      s.course_code?.toLowerCase().includes(q)
    );
  });

  const statusBadgeVariant = (status: string): 'emerald' | 'sky' | 'amber' | 'rose' | 'slate' => {
    if (status === 'Completed') return 'emerald';
    if (status === 'Ahead') return 'sky';
    if (status === 'On Track') return 'amber';
    if (status === 'Lagging') return 'rose';
    return 'slate';
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (courseFilter) params.course_id = courseFilter;
      if (studentFilter) params.student_id = studentFilter;
      if (assessmentFilter) params.assessment_id = assessmentFilter;
      const res = await api.get('/analytics/instructor/student-performance', { params });
      setRows(res.data.rows);
      setTopicStruggles(res.data.topicStruggles);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [courseFilter, studentFilter, assessmentFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Aggregate topic-wise average for chart
  const topicAggMap = new Map<string, { topic: string; sum: number; count: number }>();
  for (const t of topicStruggles) {
    const cur = topicAggMap.get(t.topic) || { topic: t.topic, sum: 0, count: 0 };
    cur.sum += t.score_pct;
    cur.count += 1;
    topicAggMap.set(t.topic, cur);
  }
  const topicChartData = Array.from(topicAggMap.values())
    .map((v) => ({ topic: v.topic, avg_pct: Math.round((v.sum / v.count) * 10) / 10 }))
    .sort((a, b) => a.avg_pct - b.avg_pct)
    .slice(0, 12);

  const strugglingTopics = topicStruggles.filter((t) => t.score_pct < 50);

  return (
    <div>
      <PageHeader
        title="Student Performance"
        subtitle="Track student assessment marks, pass/fail status, and pinpoint struggling concepts by topic."
      />

      {/* Filter Bar */}
      <div className="bg-white rounded-3xl border border-slate-100 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] mb-6 grid grid-cols-1 md:grid-cols-3 gap-3">
        <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
          <option value="">All Courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
        </select>

        <select value={studentFilter} onChange={(e) => setStudentFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
          <option value="">All Enrolled Students ({uniqueStudents.length})</option>
          {uniqueStudents.map((s) => (
            <option key={s.student_id} value={s.student_id}>
              {s.student_name} ({s.roll_number || s.student_email})
            </option>
          ))}
        </select>

        <select value={assessmentFilter} onChange={(e) => setAssessmentFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
          <option value="">All Assessments</option>
          {assessments.map((a) => <option key={a.id} value={a.id}>{a.course_code}: {a.title}</option>)}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Calculating live performance records..." />
      ) : (
        <div className="space-y-6">
          {/* Topic-wise Chart + Struggling Concepts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
              <h2 className="text-base font-bold text-slate-900">Topic-Wise Performance Overview</h2>
              <p className="text-xs text-slate-500 mb-4">Red bars fall below the 50% threshold</p>
              {topicChartData.length === 0 ? (
                <p className="text-sm text-slate-400 py-14 text-center">No topic data matching filters.</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topicChartData} margin={{ bottom: 28 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="topic" tick={{ fontSize: 10 }} angle={-18} textAnchor="end" interval={0} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val: any) => [`${val}%`, 'Avg Score']} />
                      <ReferenceLine y={50} stroke="#f43f5e" strokeDasharray="5 5" />
                      <Bar dataKey="avg_pct" radius={[8, 8, 0, 0]} maxBarSize={42}>
                        {topicChartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.avg_pct < 50 ? '#ef4444' : entry.avg_pct < 75 ? '#f59e0b' : '#10b981'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4.5 h-4.5 text-rose-500" />
                Struggling Concepts (&lt;50%)
              </h2>
              {strugglingTopics.length === 0 ? (
                <p className="text-xs text-emerald-600 font-semibold py-8 text-center">
                  No students scoring below 50% for current filters!
                </p>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {strugglingTopics.slice(0, 12).map((t, i) => (
                    <div key={i} className="rounded-xl bg-rose-50/70 border border-rose-100 px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{t.student_name}</p>
                        <p className="text-[11px] text-rose-700 truncate">{t.course_code} · {t.topic}</p>
                      </div>
                      <Badge variant="rose">{t.score_pct}%</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Enrolled Students Roster & Course Progress (includes students with 0 submissions yet) */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Users className="w-5 h-5 text-[#2563eb]" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Enrolled Students &amp; Course Progress ({filteredRoster.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Complete list of approved students in your related courses, including students with no attempts yet
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {studentFilter && (
                  <button
                    onClick={() => setStudentFilter('')}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Clear Student Filter
                  </button>
                )}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    placeholder="Search roster..."
                    className="rounded-xl border border-slate-200 bg-[#f8fbff] pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[#2563eb] focus:bg-white"
                  />
                </div>
              </div>
            </div>

            {filteredRoster.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No approved students enrolled for the selected filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left min-w-[880px]">
                  <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Student</th>
                      <th className="px-3 py-3 font-semibold">Dept</th>
                      <th className="px-3 py-3 font-semibold">Course</th>
                      <th className="px-3 py-3 font-semibold">Topics Completed</th>
                      <th className="px-3 py-3 font-semibold">Assessments</th>
                      <th className="px-3 py-3 font-semibold w-44">Course Progress</th>
                      <th className="px-3 py-3 font-semibold text-center">Avg Score</th>
                      <th className="px-3 py-3 font-semibold">Weak Topics</th>
                      <th className="px-3 py-3 font-semibold text-center">Status</th>
                      <th className="px-5 py-3 font-semibold text-right">Focus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRoster.map((s) => (
                      <tr key={`${s.course_id}-${s.student_id}`} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-slate-900">{s.student_name}</p>
                          <p className="text-[11px] text-slate-400">
                            {s.roll_number ? `${s.roll_number} · ` : ''}
                            {s.student_email}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant="slate">{s.department || 'Other'}</Badge>
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant={s.course_code === 'JAVA101' ? 'amber' : s.course_code === 'WEB101' ? 'sky' : 'indigo'}>
                            {s.course_code}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 tabular-nums">
                          <p className="text-xs font-bold text-slate-800">
                            {s.completed_topics} / {s.total_topics} ({s.topic_completion_pct}%)
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {s.in_progress_topics} in progress · {s.not_started_topics} pending
                          </p>
                        </td>
                        <td className="px-3 py-3 tabular-nums">
                          <p className="text-xs font-bold text-slate-800">
                            {s.completed_assessments} / {s.total_assessments}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {s.completed_assessments > 0
                              ? `${s.passed_count} pass · ${s.failed_count} fail`
                              : 'Not attempted'}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1 tabular-nums">
                            <span>Completed</span>
                            <span>{s.overall_progress_pct}%</span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                s.overall_progress_pct >= 75
                                  ? 'bg-emerald-500'
                                  : s.overall_progress_pct >= 40
                                  ? 'bg-[#2563eb]'
                                  : s.overall_progress_pct > 0
                                  ? 'bg-amber-500'
                                  : 'bg-slate-300'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(s.overall_progress_pct > 0 ? 4 : 0, s.overall_progress_pct))}%` }}
                            />
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center text-xs font-bold tabular-nums">
                          {s.completed_assessments > 0 ? (
                            <span
                              className={
                                s.avg_score >= 75
                                  ? 'text-emerald-600'
                                  : s.avg_score >= 50
                                  ? 'text-amber-600'
                                  : 'text-rose-600'
                              }
                            >
                              {s.avg_score}%
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 max-w-[150px]">
                          {s.weak_topics ? (
                            <p className="text-[11px] font-semibold text-rose-600 truncate" title={s.weak_topics}>
                              {s.weak_topics}
                            </p>
                          ) : (
                            <span className="text-[11px] text-emerald-600">None</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <Badge variant={statusBadgeVariant(s.status)}>{s.status}</Badge>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            onClick={() => {
                              setCourseFilter(String(s.course_id));
                              setStudentFilter(String(s.student_id));
                            }}
                            className="text-xs font-bold text-[#2563eb] hover:underline"
                          >
                            Filter
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Student Performance Table */}
          {rows.length === 0 ? (
            <EmptyState
              icon={<TrendingUp className="w-6 h-6" />}
              title="No matching student submissions"
              description="Adjust your course, student, or assessment filter."
            />
          ) : (
            <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Assessment Submissions ({rows.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Student Name</th>
                      <th className="px-5 py-3 font-semibold">Course</th>
                      <th className="px-5 py-3 font-semibold">Assessment</th>
                      <th className="px-5 py-3 font-semibold text-right">Marks</th>
                      <th className="px-5 py-3 font-semibold text-right">Percentage</th>
                      <th className="px-5 py-3 font-semibold text-center">Status</th>
                      <th className="px-5 py-3 font-semibold">Submitted</th>
                      <th className="px-5 py-3 font-semibold text-right">Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <tr key={r.attempt_id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{r.student_name}</p>
                          <p className="text-[11px] text-slate-400 font-mono">{r.roll_number || r.student_email}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge variant="indigo">{r.course_code}</Badge>
                          <span className="ml-2 text-xs text-slate-600 hidden xl:inline">{r.course_title}</span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700 font-medium">{r.assessment_title}</td>
                        <td className="px-5 py-3.5 text-right tabular-nums font-semibold">
                          {r.score_obtained} / {r.total_marks}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums font-bold">{r.percentage}%</td>
                        <td className="px-5 py-3.5 text-center">
                          <Badge variant={r.passed ? 'emerald' : 'rose'}>
                            {r.passed ? 'PASS' : 'FAIL'}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">
                          {r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : '-'}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            to={`/attempts/${r.attempt_id}/result`}
                            className="text-xs font-bold text-[#2563eb] hover:underline"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
