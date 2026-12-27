import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  Clock,
  FileText,
  Lock,
  CheckCircle2,
  Circle,
  Video,
  Presentation,
  Dumbbell,
  Eye,
} from 'lucide-react';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSpinner, Modal, PageHeader } from '../../components/ui';
import { LearningMaterial, Topic, TopicStatus } from '../../types';

function getYouTubeEmbed(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

const MAT_BADGE_STYLE: Record<string, string> = {
  PDF: 'bg-rose-50 text-rose-700 border-rose-200/80 hover:bg-rose-100',
  PPT: 'bg-amber-50 text-amber-700 border-amber-200/80 hover:bg-amber-100',
  VIDEO: 'bg-sky-50 text-sky-700 border-sky-200/80 hover:bg-sky-100',
  PRACTICE: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100',
  NOTES: 'bg-indigo-50 text-indigo-700 border-indigo-200/80 hover:bg-indigo-100',
  DOC: 'bg-violet-50 text-violet-700 border-violet-200/80 hover:bg-violet-100',
  LINK: 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200',
};

const matIcon = (type: string) => {
  if (type === 'VIDEO') return <Video className="w-3 h-3" />;
  if (type === 'PPT') return <Presentation className="w-3 h-3" />;
  if (type === 'PRACTICE') return <Dumbbell className="w-3 h-3" />;
  return <FileText className="w-3 h-3" />;
};

export const CourseDetailPage: React.FC = () => {
  const { id } = useParams();
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reading, setReading] = useState<LearningMaterial | null>(null);

  const loadCourse = useCallback(() => {
    setLoading(true);
    api
      .get(`/courses/${id}`)
      .then((res) => setData(res.data))
      .catch((err) => {
        const msg = getApiError(err);
        setError(msg);
        showToast(msg, 'error');
      })
      .finally(() => setLoading(false));
  }, [id, showToast]);

  useEffect(() => {
    loadCourse();
  }, [loadCourse]);

  const openMaterial = async (m: LearningMaterial) => {
    setReading(m);
    if (!m.is_viewed) {
      try {
        const res = await api.post(`/materials/${m.id}/view-track`);
        const info = res.data;
        setData((prev: any) => {
          if (!prev) return prev;
          return {
            ...prev,
            materials: prev.materials.map((mat: LearningMaterial) =>
              mat.id === m.id ? { ...mat, is_viewed: true } : mat
            ),
            topics: prev.topics.map((t: Topic) =>
              t.id === info.topic_id
                ? {
                    ...t,
                    completion_status: info.topic_status,
                    is_completed: info.topic_status === 'COMPLETED',
                    viewed_materials_count: info.viewed_count,
                    total_materials_count: info.total_count,
                  }
                : t
            ),
          };
        });
        setReading((cur) => (cur && cur.id === m.id ? { ...cur, is_viewed: true } : cur));
        if (info.topic_status === 'COMPLETED') {
          showToast(
            `All ${info.total_count} materials viewed! Topic finished — course progress is now ${info.course_progress_pct}%.`,
            'success'
          );
        }
      } catch {
        // Non-blocking: viewer stays open even if tracking call fails transiently
      }
    }
  };

  if (loading) return <LoadingSpinner />;
  if (error) {
    return (
      <div className="bg-white rounded-3xl border border-rose-200 p-10 text-center max-w-lg mx-auto mt-10">
        <Lock className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
        <p className="text-sm text-slate-600 mt-1">{error}</p>
        <Link to="/student/courses" className="inline-block mt-5 rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white">
          Back to My Courses
        </Link>
      </div>
    );
  }
  if (!data) return null;

  const { course, topics = [], materials = [], assessments = [] } = data;
  const completedCount = topics.filter((t: Topic) => t.is_completed).length;
  const pct = topics.length > 0 ? Math.round((completedCount / topics.length) * 100) : 0;

  // Map materials directly to each topic_id (with fallback match by topic title)
  const materialsByTopicId = new Map<number, LearningMaterial[]>();
  const materialsByTopicTitle = new Map<string, LearningMaterial[]>();
  for (const m of materials as LearningMaterial[]) {
    if (m.topic_id) {
      if (!materialsByTopicId.has(m.topic_id)) materialsByTopicId.set(m.topic_id, []);
      materialsByTopicId.get(m.topic_id)!.push(m);
    }
    const tk = (m.topic || '').toLowerCase();
    if (!materialsByTopicTitle.has(tk)) materialsByTopicTitle.set(tk, []);
    materialsByTopicTitle.get(tk)!.push(m);
  }

  // Group topics by module_group
  const grouped = new Map<string, Topic[]>();
  for (const t of topics) {
    const key = t.module_group || 'General';
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(t);
  }

  return (
    <div>
      <Link to="/student/courses" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#2563eb] mb-3">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to My Courses
      </Link>

      <PageHeader
        title={`${course.code}: ${course.title}`}
        subtitle={`Instructor: ${course.instructor_name || 'Faculty'} · ${course.description}`}
      />

      {/* Progress Banner */}
      <div className="bg-white rounded-3xl border border-slate-100 p-5 shadow-[0_8px_30px_rgb(15,23,42,0.04)] mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs font-bold mb-2">
          <span className="text-slate-700">
            Automatic Course Progress: {completedCount} / {topics.length} topics finished
            <span className="ml-1.5 font-normal text-slate-400">
              (view all materials in a topic to finish it)
            </span>
          </span>
          <span className="text-[#2563eb] tabular-nums">{pct}%</span>
        </div>
        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-blue-500 to-emerald-500 rounded-full transition-all duration-500" style={{ width: `${Math.max(pct > 0 ? 3 : 0, pct)}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Course Modules -> Topics -> Attached Materials */}
          {grouped.size > 0 && (
            <section className="space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                Course Modules &amp; Topics ({grouped.size} Modules · {topics.length} Topics · {materials.length} Materials)
              </h2>
              {Array.from(grouped.entries()).map(([group, items]) => (
                <div key={group} className="bg-white rounded-3xl border border-slate-100 p-5 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
                  <div className="flex items-center justify-between gap-2 mb-3.5 pb-2.5 border-b border-slate-100">
                    <h3 className="text-sm font-extrabold text-[#2563eb]">{group}</h3>
                    <Badge variant="slate">{items.length} topic(s)</Badge>
                  </div>
                  <div className="space-y-3">
                    {items.map((t: Topic) => {
                      const attached =
                        materialsByTopicId.get(t.id) ||
                        materialsByTopicTitle.get((t.title || '').toLowerCase()) ||
                        [];
                      const totalMats = attached.length;
                      const viewedMats = attached.filter((m) => m.is_viewed).length;
                      const topicPct = totalMats > 0 ? Math.round((viewedMats / totalMats) * 100) : 0;
                      const status: TopicStatus =
                        totalMats > 0 && viewedMats >= totalMats
                          ? 'COMPLETED'
                          : viewedMats > 0
                          ? 'IN_PROGRESS'
                          : 'NOT_STARTED';
                      return (
                        <div key={t.id} className="rounded-2xl bg-[#f8fbff] border border-slate-200/70 p-3.5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              {status === 'COMPLETED' ? (
                                <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500 shrink-0" />
                              ) : status === 'IN_PROGRESS' ? (
                                <Clock className="w-4.5 h-4.5 text-amber-500 shrink-0" />
                              ) : (
                                <Circle className="w-4.5 h-4.5 text-slate-300 shrink-0" />
                              )}
                              <span className={`text-sm font-bold ${status === 'COMPLETED' ? 'text-emerald-800' : 'text-slate-900'}`}>
                                {t.title}
                              </span>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold shrink-0 tabular-nums ${
                                status === 'COMPLETED'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                  : status === 'IN_PROGRESS'
                                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                                  : 'bg-white border-slate-200 text-slate-500'
                              }`}
                            >
                              {status === 'COMPLETED'
                                ? `Finished (${viewedMats}/${totalMats})`
                                : status === 'IN_PROGRESS'
                                ? `In Progress (${viewedMats}/${totalMats})`
                                : `Not Started (0/${totalMats})`}
                            </span>
                          </div>

                          {totalMats > 0 && (
                            <div className="mt-2 ml-7 w-48 h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  status === 'COMPLETED' ? 'bg-emerald-500' : 'bg-[#2563eb]'
                                }`}
                                style={{ width: `${topicPct}%` }}
                              />
                            </div>
                          )}

                          {/* Attached Materials directly under this topic */}
                          {attached.length > 0 && (
                            <div className="mt-2.5 pl-7 flex flex-wrap gap-2">
                              {attached.map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => openMaterial(m)}
                                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                    m.is_viewed
                                      ? 'bg-emerald-50/80 text-emerald-800 border-emerald-300/80 hover:bg-emerald-100'
                                      : MAT_BADGE_STYLE[m.material_type] || MAT_BADGE_STYLE.LINK
                                  }`}
                                >
                                  {m.is_viewed ? (
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                  ) : (
                                    matIcon(m.material_type)
                                  )}
                                  <span className="truncate max-w-[240px]">{m.title}</span>
                                  <Eye className="w-3 h-3 opacity-60 shrink-0" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>

        {/* Assessments Sidebar */}
        <div className="space-y-4">
          <h2 className="text-base font-bold text-slate-900">Assessments ({assessments.length})</h2>
          {assessments.map((a: any) => (
            <div key={a.id} className="bg-white rounded-3xl border border-slate-100 p-5 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <Badge variant={a.attempt_status === 'SUBMITTED' || a.attempt_status === 'AUTO_SUBMITTED' ? 'emerald' : a.attempt_status === 'IN_PROGRESS' ? 'amber' : 'indigo'}>
                  {a.attempt_status ? a.attempt_status.replace('_', ' ') : 'Not Attempted'}
                </Badge>
                <span className="text-xs text-slate-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {a.duration_minutes}m
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900">{a.title}</h3>
              <p className="text-xs text-slate-500 mt-1">
                {a.question_count} questions · {a.total_marks} marks · Pass {a.passing_marks_pct}%
              </p>
              <div className="mt-4">
                {a.attempt_status === 'SUBMITTED' || a.attempt_status === 'AUTO_SUBMITTED' ? (
                  <Link
                    to={`/attempts/${a.attempt_id}/result`}
                    className="block w-full text-center rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    View Result ({a.attempt_percentage}%)
                  </Link>
                ) : (
                  <Link
                    to={`/student/assessments/${a.id}/take`}
                    className="block w-full text-center rounded-xl bg-[#2563eb] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    {a.attempt_status === 'IN_PROGRESS' ? 'Resume Assessment' : 'Start Assessment'}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={Boolean(reading)}
        onClose={() => setReading(null)}
        title={reading?.title || 'Material Viewer'}
        subtitle={reading ? `${reading.topic} · ${reading.material_type}` : ''}
        size="xl"
      >
        {reading && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{reading.description}</p>
            {reading.file_name && reading.mime_type === 'application/pdf' && (
              <iframe
                src={getDownloadUrl(`/materials/${reading.id}/view`)}
                title={reading.title}
                className="w-full h-[460px] rounded-2xl border border-slate-200"
              />
            )}
            {reading.material_type === 'VIDEO' && getYouTubeEmbed(reading.external_url) && (
              <div className="space-y-2">
                <div className="aspect-video w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-900">
                  <iframe
                    src={`${getYouTubeEmbed(reading.external_url)}?rel=0`}
                    title={reading.title}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  If the embedded player is blocked by your browser or network, click &ldquo;Watch on YouTube&rdquo; below.
                </p>
              </div>
            )}
            {reading.content_text && !(reading.file_name && reading.mime_type === 'application/pdf') && (
              <div className="whitespace-pre-wrap text-xs font-mono text-slate-700 leading-relaxed bg-slate-50 rounded-xl p-4 border border-slate-200/80 max-h-[380px] overflow-y-auto">
                {reading.content_text}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              {reading.is_viewed && (
                <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Marked as Viewed
                </span>
              )}
              {reading.file_name && reading.mime_type === 'application/pdf' && (
                <a
                  href={getDownloadUrl(`/materials/${reading.id}/view`)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open PDF in New Tab
                </a>
              )}
              <a
                href={getDownloadUrl(`/materials/${reading.id}/download`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Download className="w-3.5 h-3.5" /> Download Material
              </a>
              {reading.external_url && (
                <a
                  href={reading.external_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-4 py-2 text-xs font-bold text-sky-700 hover:bg-sky-100"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> {reading.material_type === 'VIDEO' ? 'Watch on YouTube' : 'Open External Link'}
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
