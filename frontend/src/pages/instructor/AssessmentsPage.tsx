import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Clock,
  ClipboardList,
  Eye,
  EyeOff,
  CheckCircle2,
  Trash2,
  ArrowRight,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Assessment, Course } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';

export const AssessmentsPage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<Course[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    course_id: '',
    title: '',
    description: '',
    duration_minutes: 15,
    passing_marks_pct: 50,
    due_date: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, aRes] = await Promise.all([api.get('/courses'), api.get('/assessments')]);
      setCourses(cRes.data.courses);
      setAssessments(aRes.data.assessments);
      if (!form.course_id && cRes.data.courses[0]) {
        setForm((prev) => ({ ...prev, course_id: String(cRes.data.courses[0].id) }));
      }
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/assessments', {
        ...form,
        course_id: Number(form.course_id),
        duration_minutes: Number(form.duration_minutes),
        passing_marks_pct: Number(form.passing_marks_pct),
        due_date: form.due_date || null,
      });
      showToast('Assessment created! Now attach approved questions.', 'success');
      setModalOpen(false);
      navigate(`/instructor/assessments/${res.data.assessment.id}`);
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const toggleRelease = async (a: Assessment) => {
    try {
      await api.post(`/assessments/${a.id}/release-results`, {
        results_released: !a.results_released,
      });
      showToast(
        !a.results_released
          ? 'Results released! Students can now inspect correct answers.'
          : 'Results hidden! Correct answers are now concealed.',
        'success'
      );
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleDelete = async (a: Assessment) => {
    if (!window.confirm(`Delete assessment "${a.title}"?`)) return;
    try {
      await api.delete(`/assessments/${a.id}`);
      showToast('Assessment deleted.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Assessments"
        subtitle="Create timed MCQ exams, manage publication status, and control when correct answers are revealed."
        actions={
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" /> New Assessment
          </button>
        }
      />

      {loading ? (
        <LoadingSpinner />
      ) : assessments.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="w-6 h-6" />}
          title="No assessments yet"
          description="Create your first MCQ assessment and attach approved questions."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {assessments.map((a) => (
            <div key={a.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="indigo">{a.course_code}</Badge>
                    <Badge variant={a.is_published ? 'emerald' : 'amber'}>
                      {a.is_published ? 'Published' : 'Draft'}
                    </Badge>
                    <Badge variant={a.results_released ? 'sky' : 'slate'}>
                      {a.results_released ? 'Answers Released' : 'Answers Hidden'}
                    </Badge>
                  </div>
                  <button onClick={() => handleDelete(a)} className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="text-lg font-bold text-slate-900">{a.title}</h3>
                <p className="mt-1 text-sm text-slate-500 line-clamp-2">{a.description}</p>

                <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600 tabular-nums">
                  <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-slate-400" /> {a.duration_minutes} mins</span>
                  <span className="flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-slate-400" /> Pass: {a.passing_marks_pct}%</span>
                  <span>{a.question_count} questions ({a.total_marks} marks)</span>
                  <span>{a.submission_count} submissions · Avg {a.avg_score}%</span>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => toggleRelease(a)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {a.results_released ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {a.results_released ? 'Hide Answers' : 'Release Results'}
                </button>
                <Link
                  to={`/instructor/assessments/${a.id}`}
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Manage <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create MCQ Assessment">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
            <select
              required
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Assessment Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Midterm Quiz: Graph Algorithms" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (mins)</label>
              <input type="number" min={1} max={300} required value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pass Mark (%)</label>
              <input type="number" min={0} max={100} required value={form.passing_marks_pct} onChange={(e) => setForm({ ...form, passing_marks_pct: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
              <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">Cancel</button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Create Assessment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
