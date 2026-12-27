import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Users,
  ListTree,
  FileText,
  ClipboardCheck,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  EyeOff,
  Sparkles,
  ArrowRight,
  Search,
  Video,
  Presentation,
  Dumbbell,
  Download,
  ExternalLink,
} from 'lucide-react';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, LearningMaterial, Topic } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';

function groupTopics(topics: Topic[]) {
  const map = new Map<string, Topic[]>();
  for (const t of topics) {
    const key = t.module_group || 'General';
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(t);
  }
  return Array.from(map.entries());
}

const STUDENT_STATUS_BADGE: Record<string, 'emerald' | 'sky' | 'amber' | 'rose' | 'slate'> = {
  Completed: 'emerald',
  Ahead: 'sky',
  'On Track': 'amber',
  Lagging: 'rose',
  'Just Started': 'slate',
};

export const InstructorCoursesPage: React.FC = () => {
  const { showToast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<Record<number, 'syllabus' | 'students'>>({});
  const [courseTopics, setCourseTopics] = useState<Record<number, Topic[]>>({});
  const [courseMaterials, setCourseMaterials] = useState<Record<number, LearningMaterial[]>>({});
  const [previewMaterial, setPreviewMaterial] = useState<LearningMaterial | null>(null);
  const [courseStudents, setCourseStudents] = useState<Record<number, any[]>>({});
  const [loadingStudents, setLoadingStudents] = useState<Record<number, boolean>>({});
  const [studentSearch, setStudentSearch] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/courses')
      .then((res) => {
        setCourses(res.data.courses);
        if (res.data.courses[0]) {
          const firstId = res.data.courses[0].id;
          setExpandedId(firstId);
          setActiveTab({ [firstId]: 'students' });
          loadTopics(firstId);
          loadStudents(firstId);
        }
      })
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const loadTopics = async (courseId: number) => {
    try {
      const [tRes, mRes] = await Promise.all([
        courseTopics[courseId] ? Promise.resolve({ data: { topics: courseTopics[courseId] } }) : api.get('/topics', { params: { course_id: courseId } }),
        courseMaterials[courseId] ? Promise.resolve({ data: { materials: courseMaterials[courseId] } }) : api.get('/materials', { params: { course_id: courseId } }),
      ]);
      setCourseTopics((prev) => ({ ...prev, [courseId]: tRes.data.topics }));
      setCourseMaterials((prev) => ({ ...prev, [courseId]: mRes.data.materials || [] }));
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const loadStudents = async (courseId: number) => {
    if (courseStudents[courseId]) return;
    setLoadingStudents((prev) => ({ ...prev, [courseId]: true }));
    try {
      const res = await api.get('/analytics/instructor/students', { params: { course_id: courseId } });
      setCourseStudents((prev) => ({ ...prev, [courseId]: res.data.students || [] }));
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoadingStudents((prev) => ({ ...prev, [courseId]: false }));
    }
  };

  const togglePanel = (courseId: number, tab: 'syllabus' | 'students') => {
    if (expandedId === courseId && (activeTab[courseId] || 'syllabus') === tab) {
      setExpandedId(null);
      return;
    }
    setExpandedId(courseId);
    setActiveTab((prev) => ({ ...prev, [courseId]: tab }));
    if (tab === 'syllabus') loadTopics(courseId);
    else loadStudents(courseId);
  };

  if (loading) return <LoadingSpinner label="Loading assigned courses..." />;

  return (
    <div>
      <PageHeader
        title="My Courses"
        subtitle="Explore your assigned courses, full topic syllabus, enrolled students, and quick actions."
      />

      {courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title="No courses assigned"
          description="Ask an administrator to assign courses to your instructor account."
        />
      ) : (
        <div className="space-y-5">
          {courses.map((c) => {
            const isExpanded = expandedId === c.id;
            const currentTab = activeTab[c.id] || 'syllabus';
            const topics = courseTopics[c.id] || [];
            const grouped = groupTopics(topics);
            const students = courseStudents[c.id] || [];
            const q = (studentSearch[c.id] || '').trim().toLowerCase();
            const filteredStudents = students.filter(
              (s) =>
                !q ||
                s.student_name?.toLowerCase().includes(q) ||
                s.student_email?.toLowerCase().includes(q) ||
                s.roll_number?.toLowerCase().includes(q) ||
                s.department?.toLowerCase().includes(q)
            );
            const avgCourseProgress =
              students.length > 0
                ? Math.round(students.reduce((sum, s) => sum + Number(s.overall_progress_pct || 0), 0) / students.length)
                : 0;
            const attemptedStudents = students.filter((s) => s.completed_assessments > 0);
            const avgCourseScore =
              attemptedStudents.length > 0
                ? Math.round(
                    (attemptedStudents.reduce((sum, s) => sum + Number(s.avg_score || 0), 0) / attemptedStudents.length) * 10
                  ) / 10
                : 0;
            const studentsWithWeak = students.filter((s) => Boolean(s.weak_topics)).length;

            return (
              <div
                key={c.id}
                className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden"
              >
                <div className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-2">
                        <Badge variant={c.code === 'JAVA101' ? 'amber' : c.code === 'WEB101' ? 'sky' : 'indigo'}>
                          {c.code}
                        </Badge>
                        <Badge variant="slate">{c.category}</Badge>
                        {Boolean(c.pending_questions) && (
                          <Badge variant="rose">{c.pending_questions} pending AI</Badge>
                        )}
                      </div>
                      <h2 className="text-xl font-extrabold text-slate-900">{c.title}</h2>
                      <p className="text-sm text-slate-500 mt-1 max-w-2xl">{c.description}</p>

                      <div className="mt-4 flex flex-wrap gap-5 text-xs font-semibold text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="w-4 h-4 text-blue-500" /> {c.student_count} Students
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <ListTree className="w-4 h-4 text-emerald-500" /> {c.topic_count ?? topics.length} Topics
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <FileText className="w-4 h-4 text-violet-500" /> {c.material_count} Materials
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <ClipboardCheck className="w-4 h-4 text-amber-500" /> {c.assessment_count} Assessments
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        to={`/instructor/topics?course_id=${c.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#edf5ff] px-3.5 py-2 text-xs font-bold text-[#2563eb] hover:bg-blue-100"
                      >
                        <ListTree className="w-3.5 h-3.5" /> Manage Topics
                      </Link>
                      <Link
                        to={`/instructor/ai-studio?course_id=${c.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:opacity-95"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> AI MCQs
                      </Link>
                      <button
                        onClick={() => togglePanel(c.id, 'students')}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                          isExpanded && currentTab === 'students'
                            ? 'border-[#2563eb] bg-[#2563eb] text-white'
                            : 'border-blue-200 bg-[#edf5ff] text-[#2563eb] hover:bg-blue-100'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" />
                        Students ({c.student_count})
                        {isExpanded && currentTab === 'students' ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        onClick={() => togglePanel(c.id, 'syllabus')}
                        className={`inline-flex items-center gap-1 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                          isExpanded && currentTab === 'syllabus'
                            ? 'border-slate-800 bg-slate-800 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {isExpanded && currentTab === 'syllabus' ? (
                          <>Hide Syllabus <ChevronUp className="w-3.5 h-3.5" /></>
                        ) : (
                          <>View Syllabus <ChevronDown className="w-3.5 h-3.5" /></>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {isExpanded && currentTab === 'students' && (
                  <div className="bg-[#f8fbff] border-t border-slate-100 p-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          Enrolled Students &amp; Progress ({students.length})
                        </p>
                        <p className="text-xs text-slate-500">
                          Approved students enrolled in {c.code} — {c.title}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={studentSearch[c.id] || ''}
                            onChange={(e) => setStudentSearch((prev) => ({ ...prev, [c.id]: e.target.value }))}
                            placeholder="Search student or ID..."
                            className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[#2563eb]"
                          />
                        </div>
                        <Link
                          to={`/instructor/performance?course_id=${c.id}`}
                          className="text-xs font-bold text-[#2563eb] hover:underline inline-flex items-center gap-1 shrink-0"
                        >
                          Performance <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>

                    {/* Quick Course Cohort Stats */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                      <div className="rounded-2xl bg-white border border-slate-200/70 px-4 py-3">
                        <p className="text-[11px] font-medium text-slate-500">Enrolled Students</p>
                        <p className="text-xl font-extrabold text-slate-900 tabular-nums">{students.length}</p>
                      </div>
                      <div className="rounded-2xl bg-white border border-slate-200/70 px-4 py-3">
                        <p className="text-[11px] font-medium text-slate-500">Avg Completion</p>
                        <p className="text-xl font-extrabold text-[#2563eb] tabular-nums">{avgCourseProgress}%</p>
                      </div>
                      <div className="rounded-2xl bg-white border border-slate-200/70 px-4 py-3">
                        <p className="text-[11px] font-medium text-slate-500">Avg Assessment Score</p>
                        <p className="text-xl font-extrabold text-emerald-600 tabular-nums">
                          {attemptedStudents.length > 0 ? `${avgCourseScore}%` : '—'}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white border border-slate-200/70 px-4 py-3">
                        <p className="text-[11px] font-medium text-slate-500">Need Improvement</p>
                        <p className="text-xl font-extrabold text-rose-500 tabular-nums">{studentsWithWeak}</p>
                      </div>
                    </div>

                    {loadingStudents[c.id] ? (
                      <LoadingSpinner label="Loading enrolled students..." />
                    ) : filteredStudents.length === 0 ? (
                      <div className="rounded-2xl bg-white border border-dashed border-slate-200 py-8 text-center">
                        <p className="text-sm text-slate-500">
                          {students.length === 0
                            ? 'No approved students are enrolled in this course yet.'
                            : 'No students match your search.'}
                        </p>
                      </div>
                    ) : (
                      <div className="bg-white rounded-2xl border border-slate-200/70 overflow-hidden shadow-2xs">
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-left min-w-[780px]">
                            <thead className="bg-slate-50/80 text-[11px] uppercase text-slate-500 border-b border-slate-100">
                              <tr>
                                <th className="px-4 py-3 font-bold">Student</th>
                                <th className="px-3 py-3 font-bold">Dept</th>
                                <th className="px-3 py-3 font-bold">Topics Progress</th>
                                <th className="px-3 py-3 font-bold">Assessments</th>
                                <th className="px-3 py-3 font-bold w-40">Course Progress</th>
                                <th className="px-3 py-3 font-bold text-center">Avg Score</th>
                                <th className="px-3 py-3 font-bold">Weak Topics</th>
                                <th className="px-3 py-3 font-bold text-center">Status</th>
                                <th className="px-4 py-3 font-bold text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {filteredStudents.map((s) => (
                                <tr key={s.student_id} className="hover:bg-blue-50/30">
                                  <td className="px-4 py-3">
                                    <p className="font-bold text-slate-900">{s.student_name}</p>
                                    <p className="text-[11px] text-slate-500">
                                      {s.roll_number ? `${s.roll_number} · ` : ''}
                                      {s.student_email}
                                    </p>
                                  </td>
                                  <td className="px-3 py-3">
                                    <Badge variant="slate">{s.department || 'Other'}</Badge>
                                  </td>
                                  <td className="px-3 py-3 tabular-nums">
                                    <p className="font-bold text-slate-800">
                                      {s.completed_topics}/{s.total_topics} ({s.topic_completion_pct}%)
                                    </p>
                                    <p className="text-[10px] text-slate-400">
                                      {s.in_progress_topics} in progress · {s.not_started_topics} pending
                                    </p>
                                  </td>
                                  <td className="px-3 py-3 tabular-nums">
                                    <p className="font-bold text-slate-800">
                                      {s.completed_assessments}/{s.total_assessments}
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
                                  <td className="px-3 py-3 text-center font-bold tabular-nums">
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
                                      <p className="text-[11px] text-rose-600 font-semibold truncate" title={s.weak_topics}>
                                        {s.weak_topics}
                                      </p>
                                    ) : (
                                      <span className="text-[11px] text-emerald-600">None</span>
                                    )}
                                  </td>
                                  <td className="px-3 py-3 text-center">
                                    <Badge variant={STUDENT_STATUS_BADGE[s.status] || 'slate'}>{s.status}</Badge>
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <Link
                                      to={`/instructor/performance?student_id=${s.student_id}&course_id=${c.id}`}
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

                {isExpanded && currentTab === 'syllabus' && (
                  <div className="bg-[#f8fbff] border-t border-slate-100 p-6">
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-sm font-bold text-slate-900">
                        Course Syllabus ({grouped.length} Modules · {topics.length} Topics)
                      </p>
                      <Link
                        to={`/instructor/materials?course_id=${c.id}`}
                        className="text-xs font-semibold text-[#2563eb] hover:underline inline-flex items-center gap-1"
                      >
                        Add Materials <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    {grouped.length === 0 ? (
                      <p className="text-sm text-slate-500 py-4">
                        No topics added yet. Click &ldquo;Manage Topics&rdquo; to build this course syllabus.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {grouped.map(([groupName, groupItems], gIdx) => (
                          <div
                            key={groupName}
                            className="bg-white rounded-2xl border border-slate-200/70 p-4 shadow-2xs"
                          >
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <h3 className="text-sm font-bold text-slate-900">
                                <span className="text-[#2563eb] mr-1.5">{gIdx + 1}.</span>
                                {groupName}
                              </h3>
                              <Badge variant="slate">{groupItems.length} topics</Badge>
                            </div>
                            <ul className="space-y-2">
                              {groupItems.map((t) => {
                                const attached = (courseMaterials[c.id] || []).filter(
                                  (m) => m.topic_id === t.id || (!m.topic_id && m.topic?.toLowerCase() === t.title?.toLowerCase())
                                );
                                return (
                                  <li
                                    key={t.id}
                                    className="rounded-xl border border-slate-100 bg-slate-50/60 p-2.5"
                                  >
                                    <div className="flex items-center justify-between gap-2 text-xs text-slate-800 font-semibold">
                                      <span className="flex items-center gap-2 min-w-0">
                                        {t.is_published ? (
                                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                        ) : (
                                          <EyeOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                        )}
                                        <span className="truncate">{t.title}</span>
                                      </span>
                                      <span className="text-[10px] font-bold text-[#2563eb] shrink-0 tabular-nums">
                                        {attached.length} mat
                                      </span>
                                    </div>
                                    {attached.length > 0 && (
                                      <div className="mt-2 pl-5 flex flex-wrap gap-1.5">
                                        {attached.map((m) => (
                                          <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => setPreviewMaterial(m)}
                                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                              m.material_type === 'PDF'
                                                ? 'bg-rose-50 text-rose-700 border-rose-200/70 hover:bg-rose-100'
                                                : m.material_type === 'PPT'
                                                ? 'bg-amber-50 text-amber-700 border-amber-200/70 hover:bg-amber-100'
                                                : m.material_type === 'VIDEO'
                                                ? 'bg-sky-50 text-sky-700 border-sky-200/70 hover:bg-sky-100'
                                                : m.material_type === 'PRACTICE'
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70 hover:bg-emerald-100'
                                                : 'bg-indigo-50 text-indigo-700 border-indigo-200/70 hover:bg-indigo-100'
                                            }`}
                                          >
                                            {m.material_type === 'VIDEO' ? (
                                              <Video className="w-2.5 h-2.5" />
                                            ) : m.material_type === 'PPT' ? (
                                              <Presentation className="w-2.5 h-2.5" />
                                            ) : m.material_type === 'PRACTICE' ? (
                                              <Dumbbell className="w-2.5 h-2.5" />
                                            ) : (
                                              <FileText className="w-2.5 h-2.5" />
                                            )}
                                            <span className="truncate max-w-[165px]">{m.material_type}: {m.title}</span>
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(previewMaterial)}
        onClose={() => setPreviewMaterial(null)}
        title={previewMaterial?.title || 'Material Preview'}
        subtitle={previewMaterial ? `${previewMaterial.course_code} · ${previewMaterial.topic} (${previewMaterial.material_type})` : ''}
        size="xl"
      >
        {previewMaterial && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{previewMaterial.description}</p>
            {previewMaterial.file_name && previewMaterial.mime_type === 'application/pdf' && (
              <iframe
                src={getDownloadUrl(`/materials/${previewMaterial.id}/view`)}
                title={previewMaterial.title}
                className="w-full h-[460px] rounded-2xl border border-slate-200"
              />
            )}
            {previewMaterial.content_text && !(previewMaterial.file_name && previewMaterial.mime_type === 'application/pdf') && (
              <div className="whitespace-pre-wrap text-xs font-mono text-slate-700 leading-relaxed bg-slate-50 rounded-xl p-4 border border-slate-200/80 max-h-[380px] overflow-y-auto">
                {previewMaterial.content_text}
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
              <a
                href={getDownloadUrl(`/materials/${previewMaterial.id}/download`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Download className="w-3.5 h-3.5" /> Download
              </a>
              {previewMaterial.external_url && (
                <a
                  href={previewMaterial.external_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-4 py-2 text-xs font-bold text-sky-700 hover:bg-sky-100"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open Link / YouTube
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
