import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Pencil,
  Trash2,
  HelpCircle,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, Difficulty, OptionKey, Question } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';
import { QuestionText } from '../../components/QuestionText';

export const QuestionBankPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  const [courseFilter, setCourseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [diffFilter, setDiffFilter] = useState('');
  const [aiOnly, setAiOnly] = useState(false);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [form, setForm] = useState({
    course_id: '',
    topic: '',
    difficulty: 'MEDIUM' as Difficulty,
    question_text: '',
    option_a: '',
    option_b: '',
    option_c: '',
    option_d: '',
    correct_option: 'A' as OptionKey,
    explanation: '',
    marks: 2,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (courseFilter) params.course_id = courseFilter;
      if (statusFilter) params.status = statusFilter;
      if (diffFilter) params.difficulty = diffFilter;
      if (aiOnly) params.ai_only = 'true';
      if (search.trim()) params.search = search.trim();

      const [cRes, qRes] = await Promise.all([
        api.get('/courses'),
        api.get('/questions', { params }),
      ]);
      setCourses(cRes.data.courses);
      setQuestions(qRes.data.questions);
      if (!form.course_id && cRes.data.courses[0]) {
        setForm((prev) => ({ ...prev, course_id: String(cRes.data.courses[0].id) }));
      }
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [courseFilter, statusFilter, diffFilter, aiOnly, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      course_id: courses[0] ? String(courses[0].id) : '',
      topic: '',
      difficulty: 'MEDIUM',
      question_text: '',
      option_a: '',
      option_b: '',
      option_c: '',
      option_d: '',
      correct_option: 'A',
      explanation: '',
      marks: 2,
    });
    setModalOpen(true);
  };

  const openEdit = (q: Question) => {
    setEditing(q);
    setForm({
      course_id: String(q.course_id),
      topic: q.topic,
      difficulty: q.difficulty,
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_option: q.correct_option,
      explanation: q.explanation,
      marks: q.marks,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...form, course_id: Number(form.course_id), marks: Number(form.marks) };
      if (editing) {
        await api.put(`/questions/${editing.id}`, payload);
        showToast('Question updated.', 'success');
      } else {
        await api.post('/questions', payload);
        showToast('Question added to bank.', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleReview = async (id: number, action: 'APPROVE' | 'REJECT') => {
    try {
      await api.post(`/questions/${id}/review`, { action });
      showToast(action === 'APPROVE' ? 'Question approved!' : 'Question rejected.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this question from the question bank?')) return;
    try {
      await api.delete(`/questions/${id}`);
      showToast('Question deleted.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Question Bank & AI Review Queue"
        subtitle="Review, edit, approve, or reject AI-generated MCQs and manage manual questions."
        actions={
          <button
            onClick={openCreate}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" /> Add Manual Question
          </button>
        }
      />

      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search question text or topic..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="">All Courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="">All Statuses</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <select value={diffFilter} onChange={(e) => setDiffFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="">All Difficulties</option>
          <option value="EASY">Easy</option>
          <option value="MEDIUM">Medium</option>
          <option value="HARD">Hard</option>
        </select>
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={aiOnly} onChange={(e) => setAiOnly(e.target.checked)} />
          AI Only
        </label>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : questions.length === 0 ? (
        <EmptyState
          icon={<HelpCircle className="w-6 h-6" />}
          title="No questions found"
          description="Adjust your filters, create a question manually, or generate MCQs in AI Studio."
        />
      ) : (
        <div className="space-y-3.5">
          {questions.map((q) => (
            <div key={q.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="flex items-start justify-between gap-3 flex-wrap mb-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="indigo">{q.course_code}</Badge>
                  <Badge variant="sky">{q.topic}</Badge>
                  <Badge variant="slate">{q.difficulty} · {q.marks}m</Badge>
                  <Badge variant={q.status === 'APPROVED' ? 'emerald' : q.status === 'REJECTED' ? 'rose' : 'amber'}>
                    {q.status.replace('_', ' ')}
                  </Badge>
                  {q.is_ai_generated && <Badge variant="violet">AI ({q.ai_provider})</Badge>}
                </div>
                <div className="flex items-center gap-1">
                  {q.status !== 'APPROVED' && (
                    <button onClick={() => handleReview(q.id, 'APPROVE')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                  )}
                  {q.status === 'PENDING_REVIEW' && (
                    <button onClick={() => handleReview(q.id, 'REJECT')} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100">
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  )}
                  <button onClick={() => openEdit(q)} className="p-1.5 rounded-lg text-slate-500 hover:bg-indigo-50 hover:text-indigo-600">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(q.id)} className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <QuestionText text={q.question_text} className="font-semibold text-slate-900 mb-3" />
              <div className="grid sm:grid-cols-2 gap-2 text-xs">
                {(['A', 'B', 'C', 'D'] as OptionKey[]).map((k) => {
                  const text = q[`option_${k.toLowerCase()}` as keyof Question] as string;
                  const correct = q.correct_option === k;
                  return (
                    <div
                      key={k}
                      className={`rounded-lg border px-3 py-1.5 ${
                        correct ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold' : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <span className="font-bold mr-1.5">{k}.</span>
                      {text}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Question' : 'Add Manual Question'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
              <select
                required
                disabled={Boolean(editing)}
                value={form.course_id}
                onChange={(e) => setForm({ ...form, course_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              >
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Topic</label>
              <input required value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Difficulty</label>
              <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as Difficulty })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Question</label>
            <textarea required rows={3} value={form.question_text} onChange={(e) => setForm({ ...form, question_text: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {(['A', 'B', 'C', 'D'] as OptionKey[]).map((k) => {
              const field = `option_${k.toLowerCase()}` as 'option_a' | 'option_b' | 'option_c' | 'option_d';
              return (
                <div key={k}>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Option {k}</label>
                  <input required value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Correct Option</label>
              <select value={form.correct_option} onChange={(e) => setForm({ ...form, correct_option: e.target.value as OptionKey })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Marks</label>
              <input type="number" min={1} max={20} value={form.marks} onChange={(e) => setForm({ ...form, marks: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Explanation</label>
            <textarea rows={2} value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">Cancel</button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
