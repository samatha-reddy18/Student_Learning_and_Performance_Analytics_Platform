import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Plus,
  Search,
  Download,
  Trash2,
  ExternalLink,
  Upload,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, LearningMaterial } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';

export const MaterialsPage: React.FC = () => {
  const { showToast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [courseFilter, setCourseFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    course_id: '',
    title: '',
    topic: '',
    description: '',
    material_type: 'NOTES' as 'NOTES' | 'TEXT' | 'PDF' | 'LINK',
    external_url: '',
    content_text: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (courseFilter) params.course_id = courseFilter;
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
  }, [courseFilter, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('course_id', form.course_id);
      fd.append('title', form.title);
      fd.append('topic', form.topic);
      fd.append('description', form.description);
      fd.append('material_type', file ? (file.name.endsWith('.pdf') ? 'PDF' : 'TEXT') : form.material_type);
      if (form.external_url) fd.append('external_url', form.external_url);
      if (form.content_text) fd.append('content_text', form.content_text);
      if (file) fd.append('file', file);

      await api.post('/materials', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      showToast('Learning material uploaded and indexed for AI question generation!', 'success');
      setModalOpen(false);
      setFile(null);
      setForm({ ...form, title: '', topic: '', description: '', external_url: '', content_text: '' });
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
        subtitle="Upload PDF/text lecture files or study notes. Content is automatically extracted for AI MCQ generation."
        actions={
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" /> Upload Material
          </button>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or topic..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
        >
          <option value="">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : materials.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title="No materials uploaded yet"
          description="Upload lecture notes or PDFs to share with students and power AI question generation."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {materials.map((m) => (
            <div key={m.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="indigo">{m.course_code}</Badge>
                    <Badge variant="sky">{m.topic}</Badge>
                    <Badge variant="slate">{m.material_type}</Badge>
                  </div>
                  <button
                    onClick={() => handleDelete(m)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="text-base font-bold text-slate-900">{m.title}</h3>
                <p className="mt-1 text-xs text-slate-500 line-clamp-2">{m.description || m.content_text}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <a
                    href={getDownloadUrl(`/materials/${m.id}/download`)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </a>
                  {m.external_url && (
                    <a
                      href={m.external_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open Link
                    </a>
                  )}
                </div>
                <Link
                  to={`/instructor/ai-studio?course_id=${m.course_id}&material_id=${m.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Generate MCQs
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Upload Learning Material" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
              <select
                required
                value={form.course_id}
                onChange={(e) => setForm({ ...form, course_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Topic Tag</label>
              <input
                required
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                placeholder="e.g., Graph Algorithms"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Material Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Week 4 Lecture: Dijkstra & Bellman-Ford"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Material Type</label>
              <select
                value={form.material_type}
                onChange={(e) => setForm({ ...form, material_type: e.target.value as any })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
              >
                <option value="NOTES">Study Notes</option>
                <option value="PDF">PDF Document</option>
                <option value="TEXT">Text Document</option>
                <option value="LINK">External Resource Link</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">External URL (optional)</label>
              <input
                type="url"
                value={form.external_url}
                onChange={(e) => setForm({ ...form, external_url: e.target.value })}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Upload File (PDF, TXT, MD, CSV — optional)</label>
            <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-600 hover:border-indigo-400 cursor-pointer">
              <Upload className="w-4 h-4 text-indigo-600" />
              <span>{file ? file.name : 'Choose a file to extract text for AI'}</span>
              <input
                type="file"
                className="hidden"
                accept=".pdf,.txt,.md,.csv,.json,.doc,.docx,.ppt,.pptx"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Study Content / Notes (used by AI Question Generator)
            </label>
            <textarea
              rows={5}
              value={form.content_text}
              onChange={(e) => setForm({ ...form, content_text: e.target.value })}
              placeholder="Paste key definitions and concepts here, e.g.&#10;Dijkstra Algorithm: A greedy shortest-path algorithm for graphs with non-negative weights."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Uploading...' : 'Save Material'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
