import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  FileText,
  Plus,
  Search,
  Download,
  Trash2,
  ExternalLink,
  Upload,
  Sparkles,
  Pencil,
  Eye,
  Video,
  Presentation,
  Dumbbell,
  Image as ImageIcon,
  Globe,
  EyeOff,
} from 'lucide-react';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, LearningMaterial, MaterialType, Topic } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';

const TYPE_META: Record<string, { label: string; badge: 'indigo' | 'amber' | 'rose' | 'sky' | 'emerald' | 'violet' | 'slate'; icon: React.ReactNode }> = {
  PDF: { label: 'PDF Document', badge: 'rose', icon: <FileText className="w-3.5 h-3.5" /> },
  DOC: { label: 'Word Document', badge: 'sky', icon: <FileText className="w-3.5 h-3.5" /> },
  PPT: { label: 'PPT Presentation', badge: 'amber', icon: <Presentation className="w-3.5 h-3.5" /> },
  IMAGE: { label: 'Image', badge: 'emerald', icon: <ImageIcon className="w-3.5 h-3.5" /> },
  VIDEO: { label: 'Video Link', badge: 'violet', icon: <Video className="w-3.5 h-3.5" /> },
  LINK: { label: 'External Link', badge: 'sky', icon: <ExternalLink className="w-3.5 h-3.5" /> },
  NOTES: { label: 'Notes & Text', badge: 'emerald', icon: <FileText className="w-3.5 h-3.5" /> },
  PRACTICE: { label: 'Practice Exercise', badge: 'indigo', icon: <Dumbbell className="w-3.5 h-3.5" /> },
  TEXT: { label: 'Text Document', badge: 'slate', icon: <FileText className="w-3.5 h-3.5" /> },
};

function getYouTubeEmbed(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

export const MaterialsPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseTopics, setCourseTopics] = useState<Topic[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);

  const [courseFilter, setCourseFilter] = useState(searchParams.get('course_id') || '');
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [previewItem, setPreviewItem] = useState<LearningMaterial | null>(null);
  const [editing, setEditing] = useState<LearningMaterial | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    course_id: searchParams.get('course_id') || '',
    topic_id: '',
    title: '',
    topic: '',
    concept: '',
    description: '',
    material_type: 'PDF' as MaterialType,
    external_url: '',
    content_text: '',
    is_published: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (courseFilter) params.course_id = courseFilter;
      if (typeFilter) params.material_type = typeFilter;
      if (search.trim()) params.search = search.trim();
      const [cRes, mRes] = await Promise.all([
        api.get('/courses'),
        api.get('/materials', { params }),
      ]);
      setCourses(cRes.data.courses);
      setMaterials(mRes.data.materials);
      if (!form.course_id && cRes.data.courses[0]) {
        setForm((prev) => ({ ...prev, course_id: String(cRes.data.courses[0].id) }));
      }
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [courseFilter, typeFilter, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 180);
    return () => clearTimeout(t);
  }, [loadData]);

  useEffect(() => {
    if (!form.course_id) return;
    api
      .get('/topics', { params: { course_id: form.course_id } })
      .then((res) => setCourseTopics(res.data.topics))
      .catch(() => setCourseTopics([]));
  }, [form.course_id]);

  const openCreate = () => {
    setEditing(null);
    setFile(null);
    setForm({
      course_id: courseFilter || (courses[0] ? String(courses[0].id) : ''),
      topic_id: '',
      title: '',
      topic: '',
      concept: '',
      description: '',
      material_type: 'PDF',
      external_url: '',
      content_text: '',
      is_published: true,
    });
    setModalOpen(true);
  };

  const openEdit = (m: LearningMaterial) => {
    setEditing(m);
    setFile(null);
    setForm({
      course_id: String(m.course_id),
      topic_id: m.topic_id ? String(m.topic_id) : '',
      title: m.title,
      topic: m.topic,
      concept: m.concept || m.topic,
      description: m.description || '',
      material_type: m.material_type,
      external_url: m.external_url || '',
      content_text: m.content_text || '',
      is_published: m.is_published !== false,
    });
    setModalOpen(true);
  };

  const togglePublish = async (m: LearningMaterial) => {
    try {
      const next = m.is_published === false;
      const fd = new FormData();
      fd.append('is_published', String(next));
      await api.put(`/materials/${m.id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      showToast(next ? 'Material published & enrolled students notified!' : 'Material unpublished to draft.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      if (!editing) fd.append('course_id', form.course_id);
      if (form.topic_id) fd.append('topic_id', form.topic_id);
      fd.append('title', form.title);
      fd.append('topic', form.topic || 'General');
      fd.append('concept', form.concept || form.topic || 'General');
      fd.append('description', form.description);
      fd.append('material_type', form.material_type);
      fd.append('is_published', String(form.is_published));
      fd.append('external_url', form.external_url);
      fd.append('content_text', form.content_text);
      if (file) fd.append('file', file);

      if (editing) {
        await api.put(`/materials/${editing.id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        showToast('Material updated!', 'success');
      } else {
        await api.post('/materials', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        showToast(
          form.is_published
            ? 'Material uploaded, published & enrolled students notified!'
            : 'Material saved as draft!',
          'success'
        );
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (m: LearningMaterial) => {
    if (!window.confirm(`Delete material "${m.title}"?`)) return;
    try {
      await api.delete(`/materials/${m.id}`);
      showToast('Material deleted.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Learning Materials"
        subtitle="Upload PDF, Word, PPT, text, images, videos, or links. Publishing immediately shares with enrolled students."
        actions={
          <button
            onClick={openCreate}
            className="flex items-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Upload Material
          </button>
        }
      />

      <div className="bg-white rounded-3xl border border-slate-100 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] mb-6 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, topic, concept..."
            className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-400"
          />
        </div>
        <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm">
          <option value="">All Assigned Courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm">
          <option value="">All Types</option>
          <option value="PDF">PDF Document</option>
          <option value="DOC">Word Document</option>
          <option value="PPT">PPT Presentation</option>
          <option value="IMAGE">Image</option>
          <option value="VIDEO">Video Link</option>
          <option value="LINK">External Link</option>
          <option value="NOTES">Notes &amp; Text</option>
          <option value="PRACTICE">Practice Exercise</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : materials.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title="No materials found"
          description="Upload PDFs, Word docs, PPTs, images, videos, or study notes for your topics & concepts."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {materials.map((m) => {
            const meta = TYPE_META[m.material_type] || TYPE_META.NOTES;
            return (
              <div
                key={m.id}
                className="bg-white rounded-3xl border border-slate-100 p-5 shadow-[0_8px_30px_rgb(15,23,42,0.04)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="indigo">{m.course_code}</Badge>
                      <Badge variant={meta.badge}>{meta.icon}{meta.label}</Badge>
                      <Badge variant={m.is_published === false ? 'amber' : 'emerald'}>
                        {m.is_published === false ? 'Draft' : 'Published'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => togglePublish(m)} className="p-1.5 rounded-lg text-slate-400 hover:bg-emerald-50 hover:text-emerald-600" title={m.is_published === false ? 'Publish' : 'Unpublish'}>
                        {m.is_published === false ? <Globe className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button onClick={() => setPreviewItem(m)} className="p-1.5 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-[#2563eb]" title="Preview">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button onClick={() => openEdit(m)} className="p-1.5 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-[#2563eb]" title="Edit">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(m)} className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] font-semibold text-sky-600 mb-1">
                    {m.topic} {m.concept && m.concept !== m.topic ? `→ ${m.concept}` : ''}
                  </p>
                  <h3 className="text-base font-bold text-slate-900">{m.title}</h3>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-2">{m.description || m.content_text}</p>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Uploaded {new Date(m.created_at).toLocaleDateString()} {m.file_name ? `· ${m.file_name}` : ''}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setPreviewItem(m)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#edf5ff] px-3 py-1.5 text-xs font-semibold text-[#2563eb] hover:bg-blue-100"
                    >
                      <Eye className="w-3.5 h-3.5" /> Preview
                    </button>
                    <a
                      href={getDownloadUrl(`/materials/${m.id}/download`)}
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </a>
                  </div>
                  <Link
                    to={`/instructor/ai-studio?course_id=${m.course_id}&material_id=${m.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-violet-600 hover:underline"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> AI MCQs
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal (PDF iframe / Image / YouTube / Text) */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.title || 'Preview'}
        subtitle={previewItem ? `${previewItem.course_code} → ${previewItem.topic} → ${previewItem.concept || previewItem.topic}` : ''}
        size="xl"
      >
        {previewItem && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{previewItem.description}</p>
            {previewItem.file_name && previewItem.material_type === 'PDF' && (
              <iframe
                src={getDownloadUrl(`/materials/${previewItem.id}/view`)}
                title={previewItem.title}
                className="w-full h-[460px] rounded-2xl border border-slate-200"
              />
            )}
            {previewItem.file_name && previewItem.material_type === 'IMAGE' && (
              <img
                src={getDownloadUrl(`/materials/${previewItem.id}/view`)}
                alt={previewItem.title}
                className="max-h-[420px] mx-auto rounded-2xl border border-slate-200"
              />
            )}
            {previewItem.material_type === 'VIDEO' && getYouTubeEmbed(previewItem.external_url) && (
              <div className="aspect-video w-full rounded-2xl overflow-hidden border border-slate-200">
                <iframe src={getYouTubeEmbed(previewItem.external_url)!} title={previewItem.title} className="w-full h-full" allowFullScreen />
              </div>
            )}
            {previewItem.external_url && (
              <a href={previewItem.external_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-sky-50 border border-sky-200 px-4 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100">
                <ExternalLink className="w-4 h-4" /> Open URL: {previewItem.external_url}
              </a>
            )}
            {previewItem.content_text && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
                {previewItem.content_text}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Add / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Learning Material' : 'Upload & Share Learning Material'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
              <select
                required
                disabled={Boolean(editing)}
                value={form.course_id}
                onChange={(e) => setForm({ ...form, course_id: e.target.value, topic_id: '', topic: '', concept: '' })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              >
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Material Type</label>
              <select
                value={form.material_type}
                onChange={(e) => setForm({ ...form, material_type: e.target.value as MaterialType })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="PDF">PDF Document</option>
                <option value="DOC">Word Document (.doc/.docx)</option>
                <option value="PPT">PPT Presentation (.ppt/.pptx)</option>
                <option value="IMAGE">Image (.png/.jpg/.webp)</option>
                <option value="TEXT">Text File (.txt/.md)</option>
                <option value="VIDEO">Video Link</option>
                <option value="LINK">External Resource Link</option>
                <option value="NOTES">Notes &amp; Text Content</option>
                <option value="PRACTICE">Practice Exercise</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Select Syllabus Topic</label>
              <select
                value={form.topic_id}
                onChange={(e) => {
                  const t = courseTopics.find((item) => String(item.id) === e.target.value);
                  setForm({
                    ...form,
                    topic_id: e.target.value,
                    topic: t ? t.module_group : form.topic,
                    concept: t ? t.title : form.concept,
                  });
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">-- Pick topic/concept --</option>
                {courseTopics.map((t) => (
                  <option key={t.id} value={t.id}>{t.module_group}: {t.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Topic Name</label>
              <input required value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="e.g., Inheritance" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Concept</label>
              <input value={form.concept} onChange={(e) => setForm({ ...form, concept: e.target.value })} placeholder="e.g., Single inheritance" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Material Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Video / External URL (optional)</label>
            <input type="url" value={form.external_url} onChange={(e) => setForm({ ...form, external_url: e.target.value })} placeholder="https://..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Upload File (PDF, DOC/DOCX, PPT/PPTX, TXT, PNG/JPG)</label>
            <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600 hover:border-blue-400 cursor-pointer">
              <Upload className="w-4 h-4 text-[#2563eb]" />
              <span>{file ? file.name : editing?.file_name || 'Choose a file to upload'}</span>
              <input
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp,.gif"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes / Text Content (also powers AI Generator)</label>
            <textarea rows={4} value={form.content_text} onChange={(e) => setForm({ ...form, content_text: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
            Publish immediately (enrolled students receive a notification automatically — no Admin approval required)
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">Cancel</button>
            <button type="submit" disabled={submitting} className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
              {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Upload Material'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
