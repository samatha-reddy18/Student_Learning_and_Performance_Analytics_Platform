import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  Rocket,
  Frown,
  Trophy,
  Sparkles,
  BookOpen,
  AlertCircle,
  Star,
  Users,
  Search,
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner } from '../../components/ui';

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

const AVATAR_GRADIENTS = [
  'from-sky-400 to-blue-600',
  'from-emerald-400 to-teal-600',
  'from-violet-400 to-purple-600',
  'from-amber-400 to-orange-500',
  'from-rose-400 to-pink-600',
  'from-indigo-400 to-blue-600',
];

const STATUS_PILLS: Record<string, string> = {
  Lagging: 'bg-orange-50 text-orange-600 border border-orange-200/70',
  'On Track': 'bg-rose-50 text-rose-500 border border-rose-200/70',
  Ahead: 'bg-sky-50 text-sky-600 border border-sky-200/70',
  Completed: 'bg-emerald-50 text-emerald-600 border border-emerald-200/70',
  'Just Started': 'bg-slate-100 text-slate-600 border border-slate-200/80',
};

const SKILL_TEXT_COLORS: Record<string, string> = {
  Advanced: 'text-emerald-600',
  Proficient: 'text-sky-600',
  Intermediate: 'text-rose-500',
  Basic: 'text-orange-500',
};

export const InstructorDashboard: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [courseStudents, setCourseStudents] = useState<any[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = selectedCourseId ? { course_id: selectedCourseId } : {};
    Promise.all([
      api.get('/analytics/instructor/dashboard', { params }),
      api.get('/analytics/instructor/students', { params }),
    ])
      .then(([dashRes, studentsRes]) => {
        setData(dashRes.data);
        setCourseStudents(studentsRes.data.students || []);
      })
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [selectedCourseId, showToast]);

  if (loading && !data) return <LoadingSpinner label="Loading instructor dashboard..." />;
  if (!data) return null;

  const {
    summary,
    allCourses = [],
    skillProficiency = [],
    progressBreakdown = [],
    topStudents = [],
    bottomStruggling = [],
    topExcelling = [],
  } = data;

  const donutData = skillProficiency.some((d: any) => d.count > 0)
    ? skillProficiency.filter((d: any) => d.count > 0)
    : [{ name: 'No Data', count: 1, pct: 100, color: '#e2e8f0' }];

  const gaugeData = progressBreakdown.some((d: any) => d.count > 0)
    ? progressBreakdown.filter((d: any) => d.count > 0)
    : [{ name: 'No Data', count: 1, pct: 100, color: '#e2e8f0' }];

  const filteredCourseStudents = courseStudents.filter((s) => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.student_name?.toLowerCase().includes(q) ||
      s.student_email?.toLowerCase().includes(q) ||
      s.roll_number?.toLowerCase().includes(q) ||
      s.department?.toLowerCase().includes(q) ||
      s.course_code?.toLowerCase().includes(q) ||
      s.course_title?.toLowerCase().includes(q)
    );
  });

  const progressBarColor = (pct: number) =>
    pct >= 75 ? 'bg-emerald-500' : pct >= 40 ? 'bg-[#2563eb]' : pct > 0 ? 'bg-amber-500' : 'bg-slate-300';

  const scoreColor = (score: number, completed: number) => {
    if (completed === 0) return 'bg-slate-100 text-slate-500';
    if (score >= 75) return 'bg-emerald-50 text-emerald-700 border border-emerald-200/70';
    if (score >= 50) return 'bg-amber-50 text-amber-700 border border-amber-200/70';
    return 'bg-rose-50 text-rose-600 border border-rose-200/70';
  };

  return (
    <div className="space-y-6">
      {/* Header Row matching reference ("Dashboard" + right blue course switcher) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Dashboard</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time class proficiency &amp; progress across your assigned courses
          </p>
        </div>

        <div className="relative inline-flex items-center">
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="appearance-none bg-transparent pr-7 pl-2 py-1 text-base font-bold text-[#2563eb] outline-none cursor-pointer hover:text-blue-700"
          >
            <option value="">All Courses</option>
            {allCourses.map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.code})
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-[#2563eb] pointer-events-none absolute right-1" />
        </div>
      </div>

      {/* Pending AI Question Notice */}
      {summary.pendingReviewQuestions > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-4.5 h-4.5" />
            </div>
            <p className="text-sm text-amber-950 font-medium">
              <strong>{summary.pendingReviewQuestions}</strong> AI-generated MCQ(s) are waiting for your approval before publishing.
            </p>
          </div>
          <Link
            to="/instructor/questions?status=PENDING_REVIEW"
            className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-600 shrink-0"
          >
            Review Queue <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Main 2-Column Masonry Grid matching LearningMate Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Card 1: Class Statistics */}
          <section className="bg-white rounded-3xl p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] border border-slate-100">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-base font-bold text-slate-900">Class Statistics</h2>
              <span className="text-xs font-semibold text-slate-500">
                {new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center mb-6">
              <div className="flex flex-col items-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-50 via-sky-50 to-indigo-100 flex items-center justify-center mb-2.5 shadow-inner">
                  <Rocket className="w-8 h-8 text-indigo-500" />
                </div>
                <p className="text-3xl font-extrabold text-slate-900 tabular-nums leading-none">
                  {summary.totalStudents}
                </p>
                <p className="text-[11px] font-medium text-slate-500 mt-1.5">Total Students</p>
              </div>

              <div className="flex flex-col items-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-100 flex items-center justify-center mb-2.5 shadow-inner">
                  <Frown className="w-8 h-8 text-orange-500" />
                </div>
                <p className="text-3xl font-extrabold text-slate-900 tabular-nums leading-none">
                  {summary.strugglingCount}
                </p>
                <p className="text-[11px] font-medium text-slate-500 mt-1.5">Struggling</p>
              </div>

              <div className="flex flex-col items-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-100 flex items-center justify-center mb-2.5 shadow-inner">
                  <Trophy className="w-8 h-8 text-emerald-500" />
                </div>
                <p className="text-3xl font-extrabold text-slate-900 tabular-nums leading-none">
                  {summary.excellingCount}
                </p>
                <p className="text-[11px] font-medium text-slate-500 mt-1.5">Excelling</p>
              </div>
            </div>

            {/* Class Progress Inner Card */}
            <div className="rounded-2xl bg-[#f4f8ff] p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-600 mb-1.5">Class Progress</p>
                <div className="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 transition-all duration-500"
                    style={{ width: `${Math.max(4, summary.classProgressPct)}%` }}
                  />
                </div>
                <p className="text-xs font-bold text-slate-800 mt-1.5 tabular-nums">
                  {summary.classProgressPct}% of the progress
                </p>
              </div>
            </div>
          </section>

          {/* Card 2: Struggling & Excelling */}
          <section className="bg-white rounded-3xl p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Struggling &amp; Excelling</h2>
              <Link
                to="/instructor/performance"
                className="text-xs font-semibold text-slate-500 hover:text-blue-600 inline-flex items-center gap-0.5"
              >
                View Details <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Bottom 3 Struggling */}
            <div className="mb-5">
              <p className="text-xs font-bold text-rose-500 flex items-center gap-1.5 mb-3">
                <AlertCircle className="w-3.5 h-3.5" /> Bottom 3 Struggling
              </p>
              <div className="space-y-3">
                {bottomStruggling.length === 0 ? (
                  <p className="text-xs text-slate-400">No submissions yet.</p>
                ) : (
                  bottomStruggling.map((s: any, idx: number) => (
                    <div key={s.student_id} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-full bg-gradient-to-br ${AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length]} text-white text-xs font-bold flex items-center justify-center shrink-0`}
                        >
                          {initials(s.student_name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{s.student_name}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {s.weak_topics || s.course_codes || 'Needs review'} · {s.avg_score}%
                          </p>
                        </div>
                      </div>
                      <Link
                        to={`/instructor/performance?student_id=${s.student_id}`}
                        className="rounded-full border border-blue-200 bg-white px-4 py-1 text-xs font-semibold text-[#2563eb] hover:bg-blue-50 transition-colors shrink-0"
                      >
                        View
                      </Link>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Top 3 Excelling */}
            <div>
              <p className="text-xs font-bold text-amber-500 flex items-center gap-1.5 mb-3">
                <Star className="w-3.5 h-3.5 fill-amber-400" /> Top 3 Excelling
              </p>
              <div className="space-y-3">
                {topExcelling.length === 0 ? (
                  <p className="text-xs text-slate-400">No submissions yet.</p>
                ) : (
                  topExcelling.map((s: any, idx: number) => (
                    <div key={s.student_id} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-full bg-gradient-to-br ${AVATAR_GRADIENTS[(idx + 2) % AVATAR_GRADIENTS.length]} text-white text-xs font-bold flex items-center justify-center shrink-0`}
                        >
                          {initials(s.student_name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{s.student_name}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {s.course_codes} · {s.avg_score}%
                          </p>
                        </div>
                      </div>
                      <Link
                        to={`/instructor/performance?student_id=${s.student_id}`}
                        className="rounded-full border border-blue-200 bg-white px-4 py-1 text-xs font-semibold text-[#2563eb] hover:bg-blue-50 transition-colors shrink-0"
                      >
                        View
                      </Link>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card 3: Overall Class Performance (Skill Proficiency Donut + Top Students) */}
          <section className="bg-white rounded-3xl p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] border border-slate-100">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-base font-bold text-slate-900">Overall Class Performance</h2>
              <Link
                to="/reports"
                className="text-xs font-semibold text-slate-500 hover:text-blue-600 inline-flex items-center gap-0.5"
              >
                View Details <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <p className="text-xs font-medium text-slate-500 mb-4">Skill Proficiency</p>

            <div className="flex flex-col sm:flex-row items-center gap-6 mb-6">
              <div className="w-40 h-40 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="count"
                      nameKey="name"
                      innerRadius={44}
                      outerRadius={72}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {donutData.map((entry: any, i: number) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any, name: any) => [`${val} student(s)`, name]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-x-8 gap-y-4 flex-1 w-full">
                {skillProficiency.map((item: any) => (
                  <div key={item.name} className="flex items-start gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <div>
                      <p className="text-xs font-medium text-slate-500">{item.name}</p>
                      <p className="text-2xl font-extrabold text-slate-900 tabular-nums leading-tight">
                        {item.pct}%
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">
                Top Students
              </p>
              <div className="divide-y divide-slate-100">
                {topStudents.map((st: any, idx: number) => (
                  <div key={st.student_id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full bg-gradient-to-br ${AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length]} text-white text-xs font-bold flex items-center justify-center shrink-0`}
                      >
                        {initials(st.student_name)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{st.student_name}</p>
                        <p className={`text-xs font-semibold ${SKILL_TEXT_COLORS[st.skill_level] || 'text-slate-500'}`}>
                          {st.skill_level} · {st.avg_score}%
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-3.5 py-1 text-xs font-semibold shrink-0 ${STATUS_PILLS[st.progress_status] || 'bg-slate-100 text-slate-600'}`}
                    >
                      {st.progress_status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Card 4: Performance Summary (Half-Donut Gauge + Proficiency Trophy) */}
          <section className="bg-white rounded-3xl p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Performance Summary</h2>
              <Link
                to="/reports"
                className="text-xs font-semibold text-slate-500 hover:text-blue-600 inline-flex items-center gap-0.5"
              >
                View Details <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid sm:grid-cols-2 gap-6 items-center">
              <div className="relative h-36 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gaugeData}
                      dataKey="count"
                      nameKey="name"
                      startAngle={190}
                      endAngle={-10}
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={2}
                      stroke="none"
                      cy="82%"
                    >
                      {gaugeData.map((entry: any, i: number) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any, name: any) => [`${val} student(s)`, name]} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute bottom-2 text-center pointer-events-none">
                  <p className="text-3xl font-extrabold text-emerald-500 tabular-nums leading-none">
                    {summary.passRate}%
                  </p>
                  <p className="text-[11px] font-medium text-slate-400 mt-0.5">Pass Rate</p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#f4f8ff] p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xl font-extrabold text-slate-900">
                    {summary.averageProficiencyLabel}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Average Proficiency</p>
                  <p className="text-xs font-bold text-[#2563eb] mt-2 tabular-nums">
                    Avg Score: {summary.averageScore}%
                  </p>
                </div>
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-200/70 shrink-0">
                  <Trophy className="w-9 h-9" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-100">
              {progressBreakdown.map((item: any) => (
                <div key={item.name}>
                  <p className="text-xs font-bold" style={{ color: item.color }}>
                    {item.name}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {item.count} Students/{item.pct}%
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* FULL-WIDTH: Enrolled Students & Course Progress Table */}
      <section className="bg-white rounded-3xl p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] border border-slate-100">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#edf5ff] text-[#2563eb] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Enrolled Students &amp; Course Progress
              </h2>
              <p className="text-xs text-slate-500">
                Showing {filteredCourseStudents.length} of {courseStudents.length} approved enrollment(s)
                {selectedCourseId ? ' in selected course' : ' across your assigned courses'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student, ID, dept, course..."
                className="w-full rounded-xl border border-slate-200 bg-[#f8fbff] pl-9 pr-3 py-2 text-xs text-slate-700 outline-none focus:border-[#2563eb] focus:bg-white transition-colors"
              />
            </div>
            <Link
              to={selectedCourseId ? `/instructor/performance?course_id=${selectedCourseId}` : '/instructor/performance'}
              className="rounded-xl border border-blue-200 bg-[#edf5ff] px-3.5 py-2 text-xs font-bold text-[#2563eb] hover:bg-blue-100 shrink-0"
            >
              Full Report
            </Link>
          </div>
        </div>

        {filteredCourseStudents.length === 0 ? (
          <div className="py-10 text-center rounded-2xl bg-[#f8fbff] border border-dashed border-slate-200">
            <p className="text-sm font-semibold text-slate-600">
              {courseStudents.length === 0
                ? 'No approved students enrolled in the selected course(s) yet.'
                : 'No students match your search filter.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-sm text-left min-w-[920px]">
              <thead className="bg-[#f8fbff] text-[11px] uppercase tracking-wide text-slate-500 border-y border-slate-100">
                <tr>
                  <th className="py-3 pl-3 pr-4 font-bold">Student</th>
                  <th className="py-3 px-3 font-bold">Dept</th>
                  <th className="py-3 px-3 font-bold">Course</th>
                  <th className="py-3 px-3 font-bold">Topics Completed</th>
                  <th className="py-3 px-3 font-bold">Assessments</th>
                  <th className="py-3 px-3 font-bold w-44">Course Progress</th>
                  <th className="py-3 px-3 font-bold text-center">Avg Score</th>
                  <th className="py-3 px-3 font-bold">Weak Topics</th>
                  <th className="py-3 px-3 font-bold text-center">Status</th>
                  <th className="py-3 pl-3 pr-3 font-bold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCourseStudents.map((s: any, idx: number) => (
                  <tr key={`${s.course_id}-${s.student_id}`} className="hover:bg-[#f8fbff]/80 transition-colors">
                    <td className="py-3.5 pl-3 pr-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full bg-gradient-to-br ${AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length]} text-white text-xs font-bold flex items-center justify-center shrink-0`}
                        >
                          {initials(s.student_name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{s.student_name}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {s.roll_number ? `${s.roll_number} · ` : ''}
                            {s.student_email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {s.department || 'Other'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        title={s.course_title}
                        className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                          s.course_code === 'JAVA101'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                            : s.course_code === 'WEB101'
                            ? 'bg-sky-50 text-sky-700 border border-sky-200/70'
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-200/70'
                        }`}
                      >
                        {s.course_code}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <p className="text-xs font-bold text-slate-800 tabular-nums">
                        {s.completed_topics} / {s.total_topics}
                        <span className="ml-1 text-[11px] font-medium text-slate-400">
                          ({s.topic_completion_pct}%)
                        </span>
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                        {s.in_progress_topics} in progress · {s.not_started_topics} pending
                      </p>
                    </td>
                    <td className="py-3.5 px-3">
                      <p className="text-xs font-bold text-slate-800 tabular-nums">
                        {s.completed_assessments} / {s.total_assessments}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                        {s.completed_assessments > 0
                          ? `${s.passed_count} pass · ${s.failed_count} fail`
                          : 'No attempts yet'}
                      </p>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1 tabular-nums">
                        <span>Overall</span>
                        <span>{s.overall_progress_pct}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${progressBarColor(s.overall_progress_pct)}`}
                          style={{ width: `${Math.min(100, Math.max(s.overall_progress_pct > 0 ? 4 : 0, s.overall_progress_pct))}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${scoreColor(s.avg_score, s.completed_assessments)}`}>
                        {s.completed_assessments > 0 ? `${s.avg_score}%` : '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 max-w-[160px]">
                      {s.weak_topics ? (
                        <p className="text-[11px] font-semibold text-rose-600 truncate" title={s.weak_topics}>
                          {s.weak_topics}
                        </p>
                      ) : (
                        <span className="text-[11px] text-emerald-600 font-medium">None</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${STATUS_PILLS[s.status] || 'bg-slate-100 text-slate-600'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 pr-3 text-right">
                      <Link
                        to={`/instructor/performance?student_id=${s.student_id}&course_id=${s.course_id}`}
                        className="inline-flex items-center rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-[#2563eb] hover:bg-blue-50 transition-colors"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
