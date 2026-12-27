import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  BookOpen,
  UserPlus,
  ClipboardCheck,
  FileText,
  ArrowRight,
  Activity,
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
  const [reqCounts, setReqCounts] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [pendingReqs, setPendingReqs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/analytics/admin/dashboard'),
      api.get('/admin/enrollment-requests', { params: { status: 'PENDING' } }),
    ])
      .then(([dRes, rRes]) => {
        setData(dRes.data);
        setReqCounts(rRes.data.counts || { pending: 0, approved: 0, rejected: 0 });
        setPendingReqs((rRes.data.requests || []).slice(0, 5));
      })
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <LoadingSpinner label="Loading admin dashboard..." />;
  if (!data) return null;

  const {
    summary,
    recentStudents = [],
    recentInstructors = [],
    coursePerformance = [],
    recentActivities = [],
  } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        subtitle="Platform-wide overview of students, instructors, courses, enrollments, assessments, and live activity."
        actions={
          <>
            <Link
              to="/admin/students"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Manage Students
            </Link>
            <Link
              to="/admin/courses"
              className="rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Manage Courses
            </Link>
          </>
        }
      />

      {/* 6 Required Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          title="Total Students"
          value={summary.totalStudents}
          icon={<Users className="w-4.5 h-4.5" />}
          accent="indigo"
        />
        <StatCard
          title="Total Instructors"
          value={summary.totalInstructors}
          icon={<GraduationCap className="w-4.5 h-4.5" />}
          accent="violet"
        />
        <StatCard
          title="Total Courses"
          value={summary.totalCourses}
          icon={<BookOpen className="w-4.5 h-4.5" />}
          accent="sky"
        />
        <StatCard
          title="Total Enrollments"
          value={summary.totalEnrollments}
          icon={<UserPlus className="w-4.5 h-4.5" />}
          accent="emerald"
        />
        <StatCard
          title="Active Assessments"
          value={summary.publishedAssessments}
          subtitle={`${summary.totalAssessments} total`}
          icon={<ClipboardCheck className="w-4.5 h-4.5" />}
          accent="amber"
        />
        <StatCard
          title="Learning Materials"
          value={summary.totalMaterials}
          icon={<FileText className="w-4.5 h-4.5" />}
          accent="rose"
        />
      </div>

      {/* Enrollment Request Status Summary */}
      <div className="bg-white rounded-3xl border border-slate-100 p-5 shadow-[0_8px_30px_rgb(15,23,42,0.04)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Student Enrollment Requests</h2>
          <div className="flex flex-wrap gap-2 mt-2">
            <Badge variant="amber">Pending: {reqCounts.pending}</Badge>
            <Badge variant="emerald">Approved: {reqCounts.approved}</Badge>
            <Badge variant="rose">Rejected: {reqCounts.rejected}</Badge>
          </div>
          {pendingReqs.length > 0 && (
            <p className="text-xs text-slate-500 mt-2">
              Latest pending: {pendingReqs.map((r) => `${r.student_name} (${r.course_code})`).join(', ')}
            </p>
          )}
        </div>
        <Link
          to="/admin/enrollments"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600 shrink-0"
        >
          Review Requests ({reqCounts.pending}) <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Course-wise Enrollment & Performance Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Course-Wise Student Enrollment</h2>
              <p className="text-xs text-slate-500">Total enrolled students per course</p>
            </div>
            <Link to="/admin/enrollments" className="text-xs font-bold text-[#2563eb] hover:underline inline-flex items-center gap-1">
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={coursePerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val: any) => [`${val} student(s)`, 'Enrolled']} />
                <Bar dataKey="enrolled_students" fill="#10b981" radius={[8, 8, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Course-Wise Performance Overview</h2>
              <p className="text-xs text-slate-500">Average assessment percentage (red line = 50%)</p>
            </div>
            <Link to="/admin/analytics" className="text-xs font-bold text-[#2563eb] hover:underline inline-flex items-center gap-1">
              Analytics <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={coursePerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val: any) => [`${val}%`, 'Avg Score']} />
                <ReferenceLine y={50} stroke="#f43f5e" strokeDasharray="5 5" />
                <Bar dataKey="avg_score" fill="#2563eb" radius={[8, 8, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recently Registered Students, Recently Added Instructors & Recent Platform Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recently Registered Students</h2>
            <Link to="/admin/students" className="text-xs font-semibold text-[#2563eb] hover:underline">All</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentStudents.map((s: any) => (
              <div key={s.id} className="px-5 py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{s.full_name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{s.roll_number || s.email}</p>
                </div>
                <Badge variant={s.is_active ? 'emerald' : 'rose'}>{s.is_active ? 'Active' : 'Inactive'}</Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recently Added Instructors</h2>
            <Link to="/admin/instructors" className="text-xs font-semibold text-[#2563eb] hover:underline">All</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentInstructors.map((i: any) => (
              <div key={i.id} className="px-5 py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{i.full_name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{i.qualification || i.email}</p>
                </div>
                <Badge variant="violet">{i.assigned_courses} course(s)</Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#2563eb]" />
            <h2 className="text-sm font-bold text-slate-900">Recent Platform Activities</h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {recentActivities.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">No recent activities yet.</p>
            ) : (
              recentActivities.map((act: any, idx: number) => (
                <div key={idx} className="px-5 py-3">
                  <div className="flex items-center gap-2 mb-0.5">
                    <Badge variant={act.kind === 'SUBMISSION' ? 'emerald' : act.kind === 'ENROLLMENT' ? 'sky' : 'amber'}>
                      {act.kind}
                    </Badge>
                    <span className="text-[10px] text-slate-400">
                      {act.ts ? new Date(act.ts).toLocaleDateString() : ''}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">{act.description}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
