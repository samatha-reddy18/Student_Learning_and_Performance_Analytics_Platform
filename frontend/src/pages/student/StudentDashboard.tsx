import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ClipboardCheck,
  Clock,
  TrendingUp,
  Lightbulb,
  ArrowRight,
  AlertTriangle,
  FileText,
  Award,
  CheckCircle2,
  XCircle,
  Loader2,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSpinner, PageHeader, StatCard } from '../../components/ui';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [catalog, setCatalog] = useState<any[]>([]);
  const [enrollingId, setEnrollingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [dRes, cRes] = await Promise.all([
        api.get('/analytics/student/dashboard'),
        api.get('/courses/catalog'),
      ]);
      setData(dRes.data);
      setCatalog(cRes.data.courses || []);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRequestEnroll = async (courseId: number) => {
    setEnrollingId(courseId);
    try {
      const res = await api.post(`/courses/${courseId}/request-enrollment`);
      showToast(res.data.message || 'Enrollment request sent to Admin!', 'success');
      await loadAll();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setEnrollingId(null);
    }
  };

  if (loading) return <LoadingSpinner label="Loading your student dashboard..." />;
  if (!data) return null;

  const {
    summary,
    recentResults = [],
    upcomingAssessments = [],
    recentMaterials = [],
    recommendations = [],
  } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.full_name?.split(' ')[0] || 'Student'}`}
        subtitle="Track enrolled courses, complete assessments, review results, and follow personalized recommendations."
        actions={
          <Link
            to="/student/assessments"
            className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Attempt Assessments
          </Link>
        }
      />

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Enrolled Courses"
          value={summary.enrolledCourses}
          subtitle="Active enrollments"
          icon={<BookOpen className="w-5 h-5" />}
          accent="indigo"
        />
        <StatCard
          title="Completed Assessments"
          value={summary.completedAssessments}
          subtitle={`Pass rate: ${summary.passRate}%`}
          icon={<ClipboardCheck className="w-5 h-5" />}
          accent="emerald"
        />
        <StatCard
          title="Pending Assessments"
          value={summary.pendingAssessments}
          subtitle="Ready to attempt"
          icon={<Clock className="w-5 h-5" />}
          accent="amber"
        />
        <StatCard
          title="Average Score"
          value={`${summary.averageScore}%`}
          subtitle={`${summary.passedCount} passed · ${summary.failedCount} failed`}
          icon={<TrendingUp className="w-5 h-5" />}
          accent="sky"
        />
        <StatCard
          title="Recommendations"
          value={summary.weakTopicsCount}
          subtitle={summary.weakTopicsCount > 0 ? 'Topics <= 50%' : 'All on track!'}
          icon={<Lightbulb className="w-5 h-5" />}
          accent={summary.weakTopicsCount > 0 ? 'rose' : 'emerald'}
        />
      </div>

      {/* Overall Academic Progress Bar */}
      <section className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Overall Academic Progress</h2>
            <p className="text-xs text-slate-500">
              {summary.completedTopics || 0} of {summary.totalTopics || 0} topics completed ({summary.topicCompletionPct || 0}%) ·{' '}
              {summary.completedAssessments} of {summary.completedAssessments + summary.pendingAssessments} assessments submitted
            </p>
          </div>
          <Link
            to="/student/progress"
            className="text-xs font-bold text-[#2563eb] hover:underline inline-flex items-center gap-1"
          >
            Full Academic Progress <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${Math.max(2, summary.overallProgressPct || 0)}%` }}
          />
        </div>
        <p className="text-xs font-bold text-slate-700 mt-2 tabular-nums">
          {summary.overallProgressPct || 0}% Complete
        </p>
      </section>

      {/* Available Courses & Enrollment Requests */}
      <section className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Available Courses &amp; Enrollment</h2>
            <p className="text-xs text-slate-500">
              Request enrollment in any course created by Admin. Materials, topics &amp; assessments unlock after approval.
            </p>
          </div>
          <Link to="/student/courses" className="text-xs font-bold text-[#2563eb] hover:underline inline-flex items-center gap-1">
            My Approved Courses <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {catalog.map((c: any) => {
            const status = c.enrollment_status || 'NOT_ENROLLED';
            return (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-200/80 bg-[#f8fbff] p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                    <Badge variant="indigo">{c.code}</Badge>
                    {status === 'APPROVED' && (
                      <Badge variant="emerald">
                        <CheckCircle2 className="w-3 h-3" /> Approved
                      </Badge>
                    )}
                    {status === 'PENDING' && (
                      <Badge variant="amber">
                        <Clock className="w-3 h-3" /> Pending Approval
                      </Badge>
                    )}
                    {status === 'REJECTED' && (
                      <Badge variant="rose">
                        <XCircle className="w-3 h-3" /> Rejected
                      </Badge>
                    )}
                    {status === 'NOT_ENROLLED' && <Badge variant="slate">Available</Badge>}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{c.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{c.description}</p>
                  <p className="text-[11px] text-slate-400 mt-2">
                    Instructor: <strong className="text-slate-600">{c.instructor_name || 'TBA'}</strong> · {c.topic_count} topics · {c.duration || '8 Weeks'}
                  </p>
                  {status === 'REJECTED' && c.rejection_reason && (
                    <p className="mt-2 rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1.5 text-[11px] text-rose-700">
                      <strong>Reason:</strong> {c.rejection_reason}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/60">
                  {status === 'APPROVED' ? (
                    <Link
                      to={`/student/courses/${c.id}`}
                      className="block w-full text-center rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Open Course
                    </Link>
                  ) : status === 'PENDING' ? (
                    <button
                      disabled
                      className="w-full rounded-xl bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-800 cursor-not-allowed"
                    >
                      Waiting for Admin Approval
                    </button>
                  ) : (
                    <button
                      onClick={() => handleRequestEnroll(c.id)}
                      disabled={enrollingId === c.id}
                      className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#2563eb] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {enrollingId === c.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : status === 'REJECTED' ? (
                        'Request Again'
                      ) : (
                        'Enroll Now'
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Assessment Results */}
        <section className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4.5 h-4.5 text-emerald-500" /> Recent Assessment Results
            </h2>
            <Link to="/student/results" className="text-xs font-semibold text-[#2563eb] hover:underline">
              View All
            </Link>
          </div>
          {recentResults.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">No assessment results yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentResults.map((r: any) => (
                <Link
                  key={r.attempt_id}
                  to={`/attempts/${r.attempt_id}/result`}
                  className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge variant="indigo">{r.course_code}</Badge>
                      <p className="text-sm font-semibold text-slate-900 truncate">{r.assessment_title}</p>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {r.score_obtained}/{r.total_marks} marks ·{' '}
                      {r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : '-'}
                    </p>
                  </div>
                  <Badge variant={r.passed ? 'emerald' : 'rose'}>
                    {r.percentage}% · {r.passed ? 'PASS' : 'FAIL'}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Assessments */}
        <section className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4.5 h-4.5 text-amber-500" /> Upcoming Assessments
            </h2>
            <Link to="/student/assessments" className="text-xs font-semibold text-[#2563eb] hover:underline">
              View All
            </Link>
          </div>
          {upcomingAssessments.length === 0 ? (
            <p className="p-8 text-center text-sm text-emerald-600 font-medium">
              All published assessments completed!
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingAssessments.map((a: any) => (
                <div key={a.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge variant="indigo">{a.course_code}</Badge>
                      {a.attempt_status === 'IN_PROGRESS' && <Badge variant="amber">In Progress</Badge>}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">{a.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {a.duration_minutes} mins · {a.total_marks} marks · Pass {a.passing_marks_pct}%
                    </p>
                  </div>
                  <Link
                    to={`/student/assessments/${a.id}/take`}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white shrink-0 ${
                      a.attempt_status === 'IN_PROGRESS'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-[#2563eb] hover:bg-blue-700'
                    }`}
                  >
                    {a.attempt_status === 'IN_PROGRESS' ? 'Resume' : 'Start'}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recently Added Learning Materials */}
        <section className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4.5 h-4.5 text-sky-500" /> Recently Added Materials
            </h2>
            <Link to="/student/materials" className="text-xs font-semibold text-[#2563eb] hover:underline">
              Browse All
            </Link>
          </div>
          {recentMaterials.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">No published materials yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentMaterials.map((m: any) => (
                <Link
                  key={m.id}
                  to={`/student/materials?course_id=${m.course_id}&topic=${encodeURIComponent(m.topic)}`}
                  className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{m.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {m.course_code} · {m.topic}
                    </p>
                  </div>
                  <Badge variant="sky">{m.material_type}</Badge>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Weak Topics Needing Improvement (<= 50%) */}
        <section className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4.5 h-4.5 text-rose-500" /> Weak Topics (&le;50%)
            </h2>
            <Link to="/student/recommendations" className="text-xs font-semibold text-[#2563eb] hover:underline">
              View Recommendations
            </Link>
          </div>
          {recommendations.length === 0 ? (
            <p className="p-8 text-center text-sm text-emerald-600 font-semibold">
              No weak topics detected! All scores are above 50%.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recommendations.slice(0, 5).map((r: any) => (
                <div key={r.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge variant={r.priority === 'CRITICAL' ? 'rose' : r.priority === 'HIGH' ? 'amber' : 'sky'}>
                        {r.priority}
                      </Badge>
                      <span className="text-sm font-bold text-slate-900 truncate">{r.topic}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{r.course_code} · {r.course_title}</p>
                  </div>
                  <Badge variant="rose">{r.score_pct}%</Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
