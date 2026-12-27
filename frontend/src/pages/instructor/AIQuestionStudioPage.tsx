import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Pencil,
  Loader2,
  ShieldCheck,
  CheckCheck,
  BookOpen,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, Difficulty, LearningMaterial, OptionKey, Question, Topic } from '../../types';
import { Badge, Modal, PageHeader } from '../../components/ui';
import { QuestionText } from '../../components/QuestionText';

export const AIQuestionStudioPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [courses, setCourses] = useState<Course[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [aiStatus, setAiStatus] = useState<any>(null);
  const [generated, setGenerated] = useState<Question[]>([]);
  const [generating, setGenerating] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);

  const [form, setForm] = useState({
    course_id: searchParams.get('course_id') || '',
    material_id: searchParams.get('material_id') || '',
    topic: '',
    difficulty: 'MEDIUM' as Difficulty,
    question_style: 'MIXED' as 'MIXED' | 'THEORY' | 'CODING' | 'PROBLEM_SOLVING',
    count: 6,
    question_type: 'MCQ',
  });

  useEffect(() => {
    Promise.all([api.get('/courses'), api.get('/analytics/ai-status')])
      .then(([cRes, sRes]) => {
        setCourses(cRes.data.courses);
        setAiStatus(sRes.data);
        if (!form.course_id && cRes.data.courses[0]) {
          setForm((prev) => ({ ...prev, course_id: String(cRes.data.courses[0].id) }));
        }
      })
      .catch((err) => showToast(getApiError(err), 'error'));
  }, [showToast]);

  useEffect(() => {
    if (!form.course_id) return;
    Promise.all([
      api.get('/topics', { params: { course_id: form.course_id } }),
      api.get('/materials', { params: { course_id: form.course_id } }),
    ])
      .then(([tRes, mRes]) => {
        setTopics(tRes.data.topics);
        setMaterials(mRes.data.materials);
        if (!form.topic && tRes.data.topics[0]) {
          setForm((prev) => ({ ...prev, topic: tRes.data.topics[0].title }));
        }
      })
      .catch(() => {
        setTopics([]);
        setMaterials([]);
      });
  }, [form.course_id]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const payload = {
        course_id: Number(form.course_id),
        material_id: form.material_id ? Number(form.material_id) : null,
        topic: form.topic.trim() || undefined,
        difficulty: form.difficulty,
        question_style: form.question_style,
        count: Number(form.count),
      };
      const res = await api.post('/questions/generate', payload);
      setGenerated((prev) => [...res.data.questions, ...prev]);
      showToast(
        `Generated ${res.data.count} MCQ(s) via ${res.data.provider}! Initial status: Pending Approval.`,
        'success'
      );
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const reviewQuestion = async (id: number, action: 'APPROVE' | 'REJECT') => {
    try {
      const res = await api.post(`/questions/${id}/review`, { action });
      setGenerated((prev) => prev.map((q) => (q.id === id ? { ...q, ...res.data.question } : q)));
      showToast(
        action === 'APPROVE' ? 'Approved! Available for student assessments.' : 'Question rejected.',
        'success'
      );
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const approveAllPending = async () => {
    const ids = generated.filter((q) => q.status === 'PENDING_REVIEW').map((q) => q.id);
    if (ids.length === 0) return;
    try {
      await api.post('/questions/bulk-approve', { question_ids: ids });
      setGenerated((prev) => prev.map((q) => (ids.includes(q.id) ? { ...q, status: 'APPROVED' } : q)));
      showToast(`Approved ${ids.length} question(s)!`, 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      const res = await api.put(`/questions/${editing.id}`, editing);
      setGenerated((prev) => prev.map((q) => (q.id === editing.id ? { ...q, ...res.data.question } : q)));
      setEditing(null);
      showToast('Question updated.', 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const pendingCount = generated.filter((q) => q.status === 'PENDING_REVIEW').length;

  return (
    <div>
      <PageHeader
        title="AI Question Generator"
        subtitle="Generate MCQs by course, topic, and difficulty. All AI questions start as Pending Approval."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {aiStatus && (
              <Badge variant={aiStatus.activeProvider === 'builtin-nlp' ? 'indigo' : 'emerald'}>
                <Sparkles className="w-3 h-3" />
                {aiStatus.activeProvider} ({aiStatus.model})
              </Badge>
            )}
            <Link
              to="/instructor/questions"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <BookOpen className="w-3.5 h-3.5" /> Question Bank
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleGenerate}
          className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] h-fit space-y-4"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="p-2.5 rounded-2xl bg-[#edf5ff] text-[#2563eb]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Generator Settings</h2>
              <p className="text-[11px] text-slate-500">Works without external API key</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
            <select
              required
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value, material_id: '', topic: '' })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Topic (from Course Syllabus)</label>
            <select
              value={topics.some((t) => t.title === form.topic) ? form.topic : ''}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="">-- Pick topic from syllabus --</option>
              {topics.map((t) => (
                <option key={t.id} value={t.title}>
                  {t.module_group} → {t.title}
                </option>
              ))}
            </select>
            <input
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              placeholder="Or type any custom topic..."
              className="w-full mt-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Source Learning Material (optional)</label>
            <select
              value={form.material_id}
              onChange={(e) => {
                const mat = materials.find((m) => String(m.id) === e.target.value);
                setForm({ ...form, material_id: e.target.value, topic: mat ? mat.topic : form.topic });
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="">-- Topic knowledge only --</option>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.title} ({m.material_type})</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Question Variety Mix</label>
            <select
              value={form.question_style}
              onChange={(e) => setForm({ ...form, question_style: e.target.value as any })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="MIXED">Mixed (Theory + Coding + Problem Solving)</option>
              <option value="THEORY">Theory / Conceptual Only</option>
              <option value="CODING">Coding / Code Output Only</option>
              <option value="PROBLEM_SOLVING">Problem Solving / Scenario Only</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Difficulty</label>
              <select
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value as Difficulty })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Number of Questions</label>
              <input
                type="number"
                min={1}
                max={15}
                value={form.count}
                onChange={(e) => setForm({ ...form, count: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Question Type</label>
            <select
              value={form.question_type}
              disabled
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
            >
              <option value="MCQ">Multiple Choice Questions (MCQ)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60 shadow-sm"
          >
            {generating ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</> : <><Sparkles className="w-4 h-4" /> Generate MCQs</>}
          </button>

          <div className="rounded-xl bg-[#f4f8ff] border border-blue-100 p-3 flex items-start gap-2.5 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              All generated questions receive <strong>Pending Approval</strong> status. Only approved questions can be selected for assessments.
            </span>
          </div>
        </form>

        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">Generated Questions ({generated.length})</h2>
            {pendingCount > 0 && (
              <button
                onClick={approveAllPending}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <CheckCheck className="w-4 h-4" /> Approve All Pending ({pendingCount})
              </button>
            )}
          </div>

          {generated.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 px-6 py-16 text-center">
              <Sparkles className="w-9 h-9 text-[#2563eb] mx-auto mb-3 opacity-80" />
              <h3 className="font-bold text-slate-900">Generate MCQs in Seconds</h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Pick a course like <strong>Core Java Programming</strong> or <strong>Web Development</strong>, choose any syllabus topic, set difficulty, and generate review-gated questions.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {generated.map((q) => (
                <div key={q.id} className="bg-white rounded-3xl border border-slate-100 p-5 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
                  <div className="flex items-start justify-between gap-2 mb-3 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={q.status === 'APPROVED' ? 'emerald' : q.status === 'REJECTED' ? 'rose' : 'amber'}>
                        {q.status === 'PENDING_REVIEW' ? 'Pending Approval' : q.status}
                      </Badge>
                      <Badge variant="sky">{q.topic}</Badge>
                      <Badge variant="slate">{q.difficulty}</Badge>
                      <Badge variant="violet">{q.ai_provider}</Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => setEditing(q)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      {q.status !== 'APPROVED' && (
                        <button onClick={() => reviewQuestion(q.id, 'APPROVE')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                      )}
                      {q.status !== 'REJECTED' && (
                        <button onClick={() => reviewQuestion(q.id, 'REJECT')} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100">
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      )}
                    </div>
                  </div>
                  <QuestionText text={q.question_text} className="font-semibold text-slate-900 mb-3" />
                  <div className="grid sm:grid-cols-2 gap-2 text-sm mb-3">
                    {(['A', 'B', 'C', 'D'] as OptionKey[]).map((key) => {
                      const text = q[`option_${key.toLowerCase()}` as keyof Question] as string;
                      const isCorrect = q.correct_option === key;
                      return (
                        <div
                          key={key}
                          className={`rounded-xl border px-3 py-2 flex items-start gap-2 ${
                            isCorrect ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium' : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          <span className="font-bold">{key}.</span>
                          <span>{text}</span>
                        </div>
                      );
                    })}
                  </div>
                  {q.explanation && (
                    <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2">
                      <strong>Explanation:</strong> {q.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Generated Question">
        {editing && (
          <form onSubmit={saveEdit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Question Text</label>
              <textarea rows={3} required value={editing.question_text} onChange={(e) => setEditing({ ...editing, question_text: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {(['A', 'B', 'C', 'D'] as OptionKey[]).map((k) => {
                const field = `option_${k.toLowerCase()}` as 'option_a' | 'option_b' | 'option_c' | 'option_d';
                return (
                  <div key={k}>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Option {k}</label>
                    <input required value={editing[field]} onChange={(e) => setEditing({ ...editing, [field]: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Correct Option</label>
                <select value={editing.correct_option} onChange={(e) => setEditing({ ...editing, correct_option: e.target.value as OptionKey })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                  <option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Difficulty</label>
                <select value={editing.difficulty} onChange={(e) => setEditing({ ...editing, difficulty: e.target.value as Difficulty })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                  <option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Marks</label>
                <input type="number" min={1} max={20} value={editing.marks} onChange={(e) => setEditing({ ...editing, marks: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Explanation</label>
              <textarea rows={2} value={editing.explanation} onChange={(e) => setEditing({ ...editing, explanation: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white">Save Changes</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
