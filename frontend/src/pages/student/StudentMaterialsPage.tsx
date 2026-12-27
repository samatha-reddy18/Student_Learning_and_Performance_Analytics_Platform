import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileText,
  Search,
  Download,
  ExternalLink,
  Eye,
  Video,
  Presentation,
  Dumbbell,
  FolderTree,
  Image as ImageIcon,
  CheckCircle2,
} from 'lucide-react';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, LearningMaterial, Topic } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';

function getYouTubeEmbed(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

const TYPE_ICON: Record<string, React.ReactNode> = {
  PDF: <FileText className="w-3.5 h-3.5" />,
  DOC: <FileText className="w-3.5 h-3.5" />,
  PPT: <Presentation className="w-3.5 h-3.5" />,
  IMAGE: <ImageIcon className="w-3.5 h-3.5" />,
  VIDEO: <Video className="w-3.5 h-3.5" />,
  LINK: <ExternalLink className="w-3.5 h-3.5" />,
  NOTES: <FileText className="w-3.5 h-3.5" />,
  PRACTICE: <Dumbbell className="w-3.5 h-3.5" />,
};

export const StudentMaterialsPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [courses, setCourses] = useState<Course[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [courseFilter, setCourseFilter] = useState(searchParams.get('course_id') || '');
  const [topicFilter, setTopicFilter] = useState(searchParams.get('topic') || '');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [previewItem, setPreviewItem] = useState<LearningMaterial | null>(null);

  useEffect(() => {
    api.get('/courses').then((res) => setCourses(res.data.courses)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!courseFilter) {
      setTopics([]);
      return;
    }
    api
      .get('/topics', { params: { course_id: courseFilter } })
      .then((res) => setTopics(res.data.topics))
      .catch(() => setTopics([]));
  }, [courseFilter]);

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (courseFilter) params.course_id = courseFilter;
      if (topicFilter) params.topic = topicFilter;
      if (search.trim()) params.search = search.trim();
      const res = await api.get('/materials', { params });
      setMaterials(res.data.materials);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [courseFilter, topicFilter, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadMaterials, 180);
    return () => clearTimeout(t);
  }, [loadMaterials]);

  const openPreview = async (m: LearningMaterial) => {
    setPreviewItem(m);
    if (!m.is_viewed) {
      try {
        const res = await api.post(`/materials/${m.id}/view-track`);
        const info = res.data;
        setMaterials((prev) => prev.map((it) => (it.id === m.id ? { ...it, is_viewed: true } : it)));
        setPreviewItem((cur) => (cur && cur.id === m.id ? { ...cur, is_viewed: true } : cur));
        if (info.topic_status === 'COMPLETED') {
          showToast(
            `All ${info.total_count} materials viewed! Topic finished — course progress is now ${info.course_progress_pct}%.`,
            'success'
          );
        }
      } catch {
        // non-blocking
      }
    }
  };

  // Organize: Course -> Topic -> Concept -> Learning Materials
  const tree = new Map<string, Map<string, Map<string, LearningMaterial[]>>>();
  for (const m of materials) {
    const courseKey = `${m.course_code} — ${m.course_title}`;
    const topicKey = m.topic_module_group || m.topic || 'General';
    const conceptKey = m.concept || m.topic || 'Core';
    if (!tree.has(courseKey)) tree.set(courseKey, new Map());
    const tMap = tree.get(courseKey)!;
    if (!tMap.has(topicKey)) tMap.set(topicKey, new Map());
    const cMap = tMap.get(topicKey)!;
    if (!cMap.has(conceptKey)) cMap.set(conceptKey, []);
    cMap.get(conceptKey)!.push(m);
  }

  return (
    <div>
      <PageHeader
        title="Learning Materials"
        subtitle="Organized strictly from your approved courses: My Courses → Topic → Concept → Learning Materials."
      />

      <div className="bg-white rounded-3xl border border-slate-100 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] mb-6 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search materials, topics, concepts..."
            className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-400"
          />
        </div>
        <select
          value={courseFilter}
          onChange={(e) => {
            setCourseFilter(e.target.value);
            setTopicFilter('');
          }}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
        >
          <option value="">All Approved Courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
        </select>
        <select
          value={topicFilter}
          onChange={(e) => setTopicFilter(e.target.value)}
          disabled={!courseFilter}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm disabled:bg-slate-50 disabled:text-slate-400"
        >
          <option value="">{courseFilter ? 'All Topics' : 'Select a course first'}</option>
          {topics.map((t) => (
            <option key={t.id} value={t.title}>
              {t.module_group}: {t.title}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : tree.size === 0 ? (
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title="No published materials available"
          description="Only published materials inside your approved enrolled courses appear here."
        />
      ) : (
        <div className="space-y-6">
          {Array.from(tree.entries()).map(([courseName, topicsMap]) => (
            <section
              key={courseName}
              className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]"
            >
              <h2 className="text-lg font-extrabold text-slate-900 mb-4 flex items-center gap-2">
                <FolderTree className="w-5 h-5 text-[#2563eb]" />
                {courseName}
              </h2>

              <div className="space-y-4">
                {Array.from(topicsMap.entries()).map(([topicName, conceptsMap]) => (
                  <div key={topicName} className="rounded-2xl bg-[#f8fbff] border border-slate-200/70 p-4">
                    <h3 className="text-sm font-bold text-[#2563eb] mb-3">Topic: {topicName}</h3>
                    <div className="space-y-3">
                      {Array.from(conceptsMap.entries()).map(([conceptName, items]) => (
                        <div key={conceptName} className="bg-white rounded-xl border border-slate-200/70 p-4">
                          <p className="text-xs font-bold text-slate-700 mb-3">Concept: {conceptName}</p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {items.map((m) => (
                              <div key={m.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between">
                                <div>
                                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                    <Badge variant="sky">
                                      {TYPE_ICON[m.material_type] || <FileText className="w-3.5 h-3.5" />}
                                      {m.material_type}
                                    </Badge>
                                    {m.is_viewed && (
                                      <Badge variant="emerald">
                                        <CheckCircle2 className="w-3 h-3" /> Viewed
                                      </Badge>
                                    )}
                                    {m.file_name && <span className="text-[10px] text-slate-400 truncate max-w-[140px]">{m.file_name}</span>}
                                  </div>
                                  <h4 className="text-sm font-bold text-slate-900">{m.title}</h4>
                                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{m.description || m.content_text}</p>
                                </div>
                                <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex flex-wrap gap-2">
                                  <button
                                    onClick={() => openPreview(m)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#edf5ff] px-2.5 py-1 text-xs font-semibold text-[#2563eb] hover:bg-blue-100"
                                  >
                                    <Eye className="w-3.5 h-3.5" /> {m.mime_type === 'application/pdf' ? 'Open PDF' : 'Preview'}
                                  </button>
                                  <a
                                    href={getDownloadUrl(`/materials/${m.id}/download`)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                  >
                                    <Download className="w-3.5 h-3.5" /> Download
                                  </a>
                                  {m.external_url && (
                                    <a
                                      href={m.external_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" /> Open Link
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Inline PDF / Image / Video / Text Viewer Modal */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.title || 'Material Viewer'}
        subtitle={previewItem ? `${previewItem.course_code} → ${previewItem.topic} → ${previewItem.concept || previewItem.topic} (${previewItem.material_type})` : ''}
        size="xl"
      >
        {previewItem && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{previewItem.description}</p>
            {previewItem.file_name && previewItem.mime_type === 'application/pdf' && (
              <iframe
                src={getDownloadUrl(`/materials/${previewItem.id}/view`)}
                title={previewItem.title}
                className="w-full h-[500px] rounded-2xl border border-slate-200"
              />
            )}
            {previewItem.file_name && previewItem.material_type === 'IMAGE' && (
              <img
                src={getDownloadUrl(`/materials/${previewItem.id}/view`)}
                alt={previewItem.title}
                className="max-h-[460px] mx-auto rounded-2xl border border-slate-200"
              />
            )}
            {previewItem.material_type === 'VIDEO' && getYouTubeEmbed(previewItem.external_url) && (
              <div className="space-y-1.5">
                <div className="aspect-video w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-900">
                  <iframe
                    src={`${getYouTubeEmbed(previewItem.external_url)}?rel=0`}
                    title={previewItem.title}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  If the embedded player is blocked, use the &ldquo;Watch on YouTube&rdquo; link below.
                </p>
              </div>
            )}
            {previewItem.external_url && (
              <a
                href={previewItem.external_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-sky-50 border border-sky-200 px-4 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100"
              >
                <ExternalLink className="w-4 h-4" /> {previewItem.material_type === 'VIDEO' ? 'Watch on YouTube' : 'Open External Link'}
              </a>
            )}
            {previewItem.content_text && previewItem.mime_type !== 'application/pdf' && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto">
                {previewItem.content_text}
              </div>
            )}
            <div className="flex justify-end">
              <a
                href={getDownloadUrl(`/materials/${previewItem.id}/download`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Download className="w-4 h-4" /> Download File
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
