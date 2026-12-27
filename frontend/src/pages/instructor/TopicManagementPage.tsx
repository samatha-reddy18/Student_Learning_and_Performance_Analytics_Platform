import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Globe,
  EyeOff,
  ListTree,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, Topic } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';

export const TopicManagementPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(searchParams.get('course_id') || '');
  const [topics, setTopics] = useState<Topic[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Topic | null>(null);
  const [form, setForm] = useState({
    module_group: '',
    title: '',
    description: '',
    is_published: true,
  });

  useEffect(() => {
    api
      .get('/courses')
      .then((res) => {
        setCourses(res.data.courses);
        if (!selectedCourseId && res.data.courses[0]) {
          setSelectedCourseId(String(res.data.courses[0].id));
        }
      })
      .catch((err) => showToast(getApiError(err), 'error'));
  }, [showToast]);

  const loadTopics = useCallback(async () => {
    if (!selectedCourseId) return;
    setLoading(true);
    try {
      const params: any = { course_id: selectedCourseId };
      if (search.trim()) params.search = search.trim();
      if (statusFilter === 'PUBLISHED') params.is_published = 'true';
      if (statusFilter === 'DRAFT') params.is_published = 'false';
      const res = await api.get('/topics', { params });
      setTopics(res.data.topics);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedCourseId, search, statusFilter, showToast]);

  useEffect(() => {
    const t = setTimeout(loadTopics, 150);
    return () => clearTimeout(t);
  }, [loadTopics]);

  const handleCourseChange = (id: string) => {
    setSelectedCourseId(id);
    setSearchParams({ course_id: id });
  };

  const openCreate = () => {
    setEditing(null);
    const lastGroup = topics[topics.length - 1]?.module_group || 'General';
    setForm({ module_group: lastGroup, title: '', description: '', is_published: true });
    setModalOpen(true);
  };

  const openEdit = (t: Topic) => {
    setEditing(t);
    setForm({
      module_group: t.module_group,
      title: t.title,
      description: t.description || '',
      is_published: t.is_published,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/topics/${editing.id}`, form);
        showToast('Topic updated.', 'success');
      } else {
        await api.post('/topics', {
          ...form,
          course_id: Number(selectedCourseId),
        });
        showToast('Topic added to course.', 'success');
      }
      setModalOpen(false);
      loadTopics();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleDelete = async (t: Topic) => {
    if (!window.confirm(`Delete topic "${t.title}"?`)) return;
    try {
      await api.delete(`/topics/${t.id}`);
      showToast('Topic deleted.', 'success');
      loadTopics();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const togglePublish = async (t: Topic) => {
    try {
      await api.post(`/topics/${t.id}/publish`, { is_published: !t.is_published });
      showToast(!t.is_published ? 'Topic published!' : 'Topic unpublished.', 'success');
      loadTopics();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const moveTopic = async (index: number, dir: -1 | 1) => {
    if (search.trim() || statusFilter !== 'ALL') {
      showToast('Clear search and filters before reordering topics.', 'info');
      return;
    }
    const target = index + dir;
    if (target < 0 || target >= topics.length) return;
    const next = [...topics];
    [next[index], next[target]] = [next[target], next[index]];
    setTopics(next);
    try {
      await api.post('/topics/reorder', {
        course_id: Number(selectedCourseId),
        ordered_ids: next.map((t) => t.id),
      });
      showToast('Topic order saved.', 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
      loadTopics();
    }
  };

  const publishedCount = topics.filter((t) => t.is_published).length;

  return (
    <div>
      <PageHeader
        title="Topic Management"
        subtitle="Organize, reorder, edit, and publish/unpublish topics for each assigned course."
        actions={
          <button
            onClick={openCreate}
            disabled={!selectedCourseId}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> Add Topic
          </button>
        }
      />

      <div className="bg-white rounded-3xl border border-slate-100 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] mb-6 flex flex-col md:flex-row gap-3">
        <select
          value={selectedCourseId}
          onChange={(e) => handleCourseChange(e.target.value)}
          className="rounded-xl border border-slate-200 bg-[#f8fbff] px-4 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-blue-400"
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>

        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter topics by title or module group..."
            className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-400"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Unpublished</option>
        </select>
      </div>

      <div className="flex items-center gap-3 mb-4 text-xs font-semibold text-slate-500">
        <Badge variant="indigo">{topics.length} total topics</Badge>
        <Badge variant="emerald">{publishedCount} published</Badge>
        <Badge variant="slate">{topics.length - publishedCount} unpublished</Badge>
        <span className="hidden sm:inline text-slate-400">Use ↑ ↓ arrows to reorder topics cleanly</span>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : topics.length === 0 ? (
        <EmptyState
          icon={<ListTree className="w-6 h-6" />}
          title="No topics found"
          description="Add a new topic or clear your search filter."
        />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold w-24">Order</th>
                  <th className="px-5 py-3 font-semibold">Module Group</th>
                  <th className="px-5 py-3 font-semibold">Topic Title</th>
                  <th className="px-5 py-3 font-semibold text-center">Status</th>
                  <th className="px-5 py-3 font-semibold text-center">Materials / Qs</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topics.map((t, idx) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-1">
                        <span className="w-6 text-xs font-bold text-slate-500 tabular-nums">#{idx + 1}</span>
                        <button
                          onClick={() => moveTopic(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-[#2563eb] disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => moveTopic(idx, 1)}
                          disabled={idx === topics.length - 1}
                          className="p-1 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-[#2563eb] disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant="sky">{t.module_group}</Badge>
                    </td>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900">{t.title}</p>
                      {t.description && (
                        <p className="text-xs text-slate-400 line-clamp-1">{t.description}</p>
                      )}
                    </td>
                    <td className="px-5 py-3 text-center">
                      <Badge variant={t.is_published ? 'emerald' : 'amber'}>
                        {t.is_published ? 'Published' : 'Unpublished'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-center text-xs text-slate-500 tabular-nums">
                      {t.material_count || 0} / {t.question_count || 0}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => togglePublish(t)}
                          className={`p-1.5 rounded-lg text-xs ${
                            t.is_published
                              ? 'text-amber-600 hover:bg-amber-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                          title={t.is_published ? 'Unpublish' : 'Publish'}
                        >
                          {t.is_published ? <EyeOff className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => openEdit(t)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#2563eb]"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(t)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Topic' : 'Add New Topic'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Module / Section Group</label>
            <input
              required
              value={form.module_group}
              onChange={(e) => setForm({ ...form, module_group: e.target.value })}
              placeholder="e.g., Exception Handling"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Topic Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Try-with-resources"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.is_published}
              onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
            />
            Publish immediately (visible to enrolled students)
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              {editing ? 'Save Changes' : 'Add Topic'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
