import React, { useEffect, useState } from 'react';
import { FolderTree, Eye, Download, ExternalLink, FileText } from 'lucide-react';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';

function getYouTubeEmbed(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

export const AdminMaterialsPage: React.FC = () => {
  const { showToast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseFilter, setCourseFilter] = useState('');
  const [materials, setMaterials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewItem, setPreviewItem] = useState<any | null>(null);

  useEffect(() => {
    api.get('/courses').then((res) => setCourses(res.data.courses || [])).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .get('/admin/all-materials', { params: courseFilter ? { course_id: courseFilter } : {} })
      .then((res) => setMaterials(res.data.materials || []))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [courseFilter, showToast]);

  // Organize hierarchically: Course -> Topic (module_group) -> Concept -> Learning Materials
  const tree = new Map<string, Map<string, Map<string, any[]>>>();
  for (const m of materials) {
    const courseKey = `${m.course_code} — ${m.course_title}`;
    const topicKey = m.module_group || m.topic || 'General';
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
        title="All Topics & Learning Materials"
        subtitle="Structured view of every resource shared by instructors: Course → Topic → Concept → Learning Materials."
        actions={
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium"
          >
            <option value="">All Courses</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
          </select>
        }
      />

      {loading ? (
        <LoadingSpinner />
      ) : tree.size === 0 ? (
        <EmptyState
          icon={<FolderTree className="w-6 h-6" />}
          title="No materials found"
          description="Materials uploaded by instructors will appear here organized by Course → Topic → Concept."
        />
      ) : (
        <div className="space-y-6">
          {Array.from(tree.entries()).map(([courseName, topicsMap]) => (
            <div key={courseName} className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
              <h2 className="text-lg font-extrabold text-slate-900 mb-4 flex items-center gap-2">
                <FolderTree className="w-5 h-5 text-[#2563eb]" />
                {courseName}
              </h2>

              <div className="space-y-4">
                {Array.from(topicsMap.entries()).map(([topicName, conceptsMap]) => (
                  <div key={topicName} className="rounded-2xl bg-[#f8fbff] border border-slate-200/60 p-4">
                    <h3 className="text-sm font-bold text-[#2563eb] mb-3">Topic: {topicName}</h3>

                    <div className="space-y-3">
                      {Array.from(conceptsMap.entries()).map(([conceptName, items]) => (
                        <div key={conceptName} className="bg-white rounded-xl border border-slate-200/70 p-3.5">
                          <p className="text-xs font-bold text-slate-700 mb-2">Concept: {conceptName}</p>
                          <div className="space-y-2">
                            {items.map((m) => (
                              <div key={m.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <Badge variant="sky">{m.material_type}</Badge>
                                    <span className="font-semibold text-slate-900">{m.title}</span>
                                    {!m.is_published && <Badge variant="amber">Draft</Badge>}
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    Instructor: <strong>{m.instructor_name || 'Faculty'}</strong> · Uploaded {new Date(m.created_at).toLocaleDateString()}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    onClick={() => setPreviewItem(m)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#edf5ff] px-2.5 py-1 text-xs font-semibold text-[#2563eb] hover:bg-blue-100"
                                  >
                                    <Eye className="w-3.5 h-3.5" /> View
                                  </button>
                                  <a
                                    href={getDownloadUrl(`/materials/${m.id}/download`)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                                  >
                                    <Download className="w-3.5 h-3.5" /> Download
                                  </a>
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
            </div>
          ))}
        </div>
      )}

      {/* Material Viewer Modal (PDF iframe / Image / YouTube / Notes) */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.title || 'Material Viewer'}
        subtitle={previewItem ? `${previewItem.course_code} → ${previewItem.topic} → ${previewItem.concept} (${previewItem.material_type})` : ''}
        size="xl"
      >
        {previewItem && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              Uploaded by <strong>{previewItem.instructor_name}</strong> on {new Date(previewItem.created_at).toLocaleString()}
            </p>
            {previewItem.description && <p className="text-sm text-slate-700">{previewItem.description}</p>}

            {previewItem.file_name && previewItem.material_type === 'PDF' && (
              <iframe
                src={getDownloadUrl(`/materials/${previewItem.id}/view`)}
                title={previewItem.title}
                className="w-full h-[460px] rounded-xl border border-slate-200"
              />
            )}
            {previewItem.file_name && previewItem.material_type === 'IMAGE' && (
              <img
                src={getDownloadUrl(`/materials/${previewItem.id}/view`)}
                alt={previewItem.title}
                className="max-h-[420px] mx-auto rounded-xl border border-slate-200"
              />
            )}
            {previewItem.material_type === 'VIDEO' && getYouTubeEmbed(previewItem.external_url) && (
              <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-200">
                <iframe src={getYouTubeEmbed(previewItem.external_url)!} title={previewItem.title} className="w-full h-full" allowFullScreen />
              </div>
            )}
            {previewItem.external_url && (
              <a
                href={previewItem.external_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 border border-sky-200 px-4 py-2 text-xs font-semibold text-sky-700"
              >
                <ExternalLink className="w-4 h-4" /> Open URL: {previewItem.external_url}
              </a>
            )}
            {previewItem.content_text && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800 whitespace-pre-wrap max-h-64 overflow-y-auto">
                <FileText className="w-4 h-4 inline mr-1.5 text-slate-400" />
                {previewItem.content_text}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
