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
  ArrowLeft,
  Pencil,
  Globe,
  Lock,
  Calendar,
  Sparkles,
  RefreshCw,
  Check,
  X,
  FileText,
  Loader2,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Assessment, Course, Difficulty, Question, Topic } from '../../types';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../../components/ui';
import { QuestionText } from '../../components/QuestionText';

type QuestionStyleChoice = 'MIXED' | 'THEORY' | 'CODING' | 'PROBLEM_SOLVING';

function safeParseTopics(json?: string): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const AssessmentsPage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<Course[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [courseFilter, setCourseFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<'build' | 'preview'>('build');
  const [editing, setEditing] = useState<Assessment | null>(null);
  const [courseTopics, setCourseTopics] = useState<Topic[]>([]);
  const [approvedQuestions, setApprovedQuestions] = useState<Question[]>([]);
  const [selectedQIds, setSelectedQIds] = useState<number[]>([]);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Inline AI Generation & Smart Review / Auto-Replace State
  const [aiDifficulty, setAiDifficulty] = useState<Difficulty>('MEDIUM');
  const [aiStyle, setAiStyle] = useState<QuestionStyleChoice>('MIXED');
  const [aiCount, setAiCount] = useState<number>(6);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiReplacing, setAiReplacing] = useState(false);
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [aiPending, setAiPending] = useState<Question[]>([]);
  const [markedRejectIds, setMarkedRejectIds] = useState<number[]>([]);
  const [aiReplacedCount, setAiReplacedCount] = useState<number>(0);
  const [showAllBankQs, setShowAllBankQs] = useState(false);

  const [form, setForm] = useState({
    course_id: '',
    title: '',
    description: '',
    duration_minutes: 20,
    passing_marks: 6,
    passing_marks_pct: 50,
    start_date: '',
    end_date: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, aRes] = await Promise.all([
        api.get('/courses'),
        api.get('/assessments', { params: courseFilter ? { course_id: courseFilter } : {} }),
      ]);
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
  }, [courseFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!modalOpen || !form.course_id) return;
    Promise.all([
      api.get('/topics', { params: { course_id: form.course_id } }),
      api.get('/questions', { params: { course_id: form.course_id, status: 'APPROVED' } }),
    ])
      .then(([tRes, qRes]) => {
        setCourseTopics(tRes.data.topics);
        setApprovedQuestions(qRes.data.questions);
      })
      .catch(() => {
        setCourseTopics([]);
        setApprovedQuestions([]);
      });
  }, [modalOpen, form.course_id]);

  const openCreate = () => {
    setEditing(null);
    setModalStep('build');
    setSelectedQIds([]);
    setSelectedTopics([]);
    setAiPending([]);
    setMarkedRejectIds([]);
    setAiReplacedCount(0);
    setShowAllBankQs(false);
    setAiCount(5);
    setAiDifficulty('MEDIUM');
    setForm({
      course_id: courseFilter || (courses[0] ? String(courses[0].id) : ''),
      title: '',
      description: '',
      duration_minutes: 20,
      passing_marks: 4,
      passing_marks_pct: 50,
      start_date: new Date().toISOString().slice(0, 10),
      end_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    });
    setModalOpen(true);
  };

  const openEdit = (a: Assessment) => {
    setEditing(a);
    setModalStep('build');
    setSelectedTopics(safeParseTopics(a.topics_json));
    setSelectedQIds([]);
    setAiPending([]);
    setMarkedRejectIds([]);
    setAiReplacedCount(0);
    setShowAllBankQs(true);
    setForm({
      course_id: String(a.course_id),
      title: a.title,
      description: a.description || '',
      duration_minutes: a.duration_minutes,
      passing_marks: Number(a.passing_marks || 0),
      passing_marks_pct: a.passing_marks_pct,
      start_date: a.start_date ? a.start_date.slice(0, 10) : '',
      end_date: a.end_date ? a.end_date.slice(0, 10) : a.due_date ? a.due_date.slice(0, 10) : '',
    });
    setModalOpen(true);
  };

  const selectedQuestionsList = approvedQuestions.filter((q) => selectedQIds.includes(q.id));
  const selectedTotalMarks = selectedQuestionsList.reduce((sum, q) => sum + Number(q.marks || 0), 0);

  const visibleBankQuestions =
    showAllBankQs || selectedTopics.length === 0
      ? approvedQuestions
      : approvedQuestions.filter((q) =>
          selectedTopics.some((t) => t.toLowerCase() === (q.topic || '').toLowerCase()) ||
          selectedQIds.includes(q.id)
        );

  // ---------- INLINE AI GENERATION & SMART AUTO-REPLACEMENT ----------
  const handleGenerateForTopics = async () => {
    if (!form.course_id || selectedTopics.length === 0) {
      showToast('Select at least one topic first to enable AI generation.', 'error');
      return;
    }
    setAiGenerating(true);
    try {
      const res = await api.post('/questions/generate-batch', {
        course_id: Number(form.course_id),
        topics: selectedTopics,
        difficulty: aiDifficulty,
        question_style: aiStyle,
        count: Math.max(1, Math.min(30, Number(aiCount || 6))),
        exclude_questions: [
          ...aiPending.map((q) => q.question_text),
          ...selectedQuestionsList.map((q) => q.question_text),
        ],
      });
      const created: Question[] = res.data.questions || [];
      setAiPending((prev) => [...prev, ...created]);
      showToast(
        `AI generated ${created.length} question(s) across ${selectedTopics.length} topic(s). Review below to approve or reject.`,
        'success'
      );
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleApproveOne = async (q: Question) => {
    setReviewingId(q.id);
    try {
      const res = await api.post(`/questions/${q.id}/review`, { action: 'APPROVE' });
      const approvedQ: Question = res.data.question;
      setAiPending((prev) => prev.filter((item) => item.id !== q.id));
      setMarkedRejectIds((prev) => prev.filter((id) => id !== q.id));
      setApprovedQuestions((prev) => (prev.some((x) => x.id === approvedQ.id) ? prev : [approvedQ, ...prev]));
      setSelectedQIds((prev) => (prev.includes(approvedQ.id) ? prev : [...prev, approvedQ.id]));
      showToast('Approved and added to your assessment paper!', 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setReviewingId(null);
    }
  };

  const handleApproveAllPending = async () => {
    const idsToApprove = aiPending.filter((q) => !markedRejectIds.includes(q.id)).map((q) => q.id);
    if (idsToApprove.length === 0) return;
    setAiReplacing(true);
    try {
      await api.post('/questions/bulk-approve', { question_ids: idsToApprove });
      const approvedNow = aiPending
        .filter((q) => idsToApprove.includes(q.id))
        .map((q) => ({ ...q, status: 'APPROVED' as const }));
      setAiPending((prev) => prev.filter((q) => !idsToApprove.includes(q.id)));
      setApprovedQuestions((prev) => {
        const existing = new Set(prev.map((x) => x.id));
        return [...approvedNow.filter((x) => !existing.has(x.id)), ...prev];
      });
      setSelectedQIds((prev) => Array.from(new Set([...prev, ...idsToApprove])));
      showToast(`Approved all ${idsToApprove.length} question(s)! No extra generation needed.`, 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setAiReplacing(false);
    }
  };

  const handleRejectAndReplaceOne = async (q: Question) => {
    setReviewingId(q.id);
    try {
      const res = await api.post(`/questions/${q.id}/review`, {
        action: 'REJECT',
        replace_on_reject: true,
        exclude_questions: [
          ...aiPending.map((x) => x.question_text),
          ...selectedQuestionsList.map((x) => x.question_text),
        ],
      });
      const replacement: Question | null = res.data.replacement;
      setMarkedRejectIds((prev) => prev.filter((id) => id !== q.id));
      setAiReplacedCount((c) => c + 1);
      setAiPending((prev) => {
        const without = prev.filter((item) => item.id !== q.id);
        return replacement ? [...without, replacement] : without;
      });
      showToast('Rejected and replaced with 1 new AI question on the same topic. Approved questions kept!', 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setReviewingId(null);
    }
  };

  const toggleMarkReject = (id: number) => {
    setMarkedRejectIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleReplaceMarkedRejected = async () => {
    if (markedRejectIds.length === 0) return;
    setAiReplacing(true);
    try {
      const res = await api.post('/questions/replace-rejected', {
        course_id: Number(form.course_id),
        rejected_ids: markedRejectIds,
        question_style: aiStyle,
        exclude_questions: [
          ...aiPending.map((x) => x.question_text),
          ...selectedQuestionsList.map((x) => x.question_text),
        ],
      });
      const replacements: Question[] = res.data.replacements || [];
      setAiPending((prev) => [
        ...prev.filter((q) => !markedRejectIds.includes(q.id)),
        ...replacements,
      ]);
      setAiReplacedCount((c) => c + Number(res.data.rejectedCount || markedRejectIds.length));
      setMarkedRejectIds([]);
      showToast(
        `Replaced ${res.data.rejectedCount} rejected question(s) with ${replacements.length} fresh AI question(s)! Approved questions kept untouched.`,
        'success'
      );
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setAiReplacing(false);
    }
  };

  const handleRejectAllPending = async () => {
    const allIds = aiPending.map((q) => q.id);
    if (allIds.length === 0) return;
    setAiReplacing(true);
    try {
      const res = await api.post('/questions/replace-rejected', {
        course_id: Number(form.course_id),
        rejected_ids: allIds,
        question_style: aiStyle,
        exclude_questions: [
          ...aiPending.map((x) => x.question_text),
          ...selectedQuestionsList.map((x) => x.question_text),
        ],
      });
      const replacements: Question[] = res.data.replacements || [];
      setAiPending(replacements);
      setAiReplacedCount((c) => c + allIds.length);
      setMarkedRejectIds([]);
      showToast(
        `Rejected all ${allIds.length} question(s) and generated ${replacements.length} fresh replacements!`,
        'success'
      );
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setAiReplacing(false);
    }
  };

  // ---------- PREVIEW BEFORE PUBLISH & SAVE ----------
  const goToPreview = () => {
    if (!form.title.trim()) {
      showToast('Please enter an assessment title before previewing the paper.', 'error');
      return;
    }
    if (selectedQIds.length === 0) {
      showToast('Approve or select at least 1 question before previewing the assessment paper.', 'error');
      return;
    }
    if (aiPending.length > 0) {
      showToast(`Note: ${aiPending.length} pending AI question(s) are NOT included until approved.`, 'info');
    }
    setModalStep('preview');
  };

  const handleFinalSave = async (publishNow: boolean) => {
    if (publishNow && selectedQIds.length === 0 && !editing) {
      showToast('Cannot publish an assessment with 0 approved questions.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        course_id: Number(form.course_id),
        title: form.title,
        description: form.description,
        topics: selectedTopics,
        duration_minutes: Number(form.duration_minutes),
        passing_marks: Number(form.passing_marks),
        passing_marks_pct: Number(form.passing_marks_pct),
        start_date: form.start_date || null,
        end_date: form.end_date || null,
      };

      if (editing) {
        await api.put(`/assessments/${editing.id}`, payload);
        if (selectedQIds.length > 0) {
          await api.post(`/assessments/${editing.id}/questions`, { question_ids: selectedQIds });
        }
        if (publishNow) {
          await api.post(`/assessments/${editing.id}/publish`, { is_published: true });
        }
        showToast(publishNow ? 'Assessment updated & published!' : 'Assessment updated!', 'success');
        setModalOpen(false);
        loadData();
      } else {
        const res = await api.post('/assessments', payload);
        const newId = res.data.assessment.id;
        if (selectedQIds.length > 0) {
          await api.post(`/assessments/${newId}/questions`, { question_ids: selectedQIds });
        }
        if (publishNow && selectedQIds.length > 0) {
          await api.post(`/assessments/${newId}/publish`, { is_published: true });
        }
        showToast(
          publishNow ? 'Assessment paper published to enrolled students!' : 'Assessment saved as draft!',
          'success'
        );
        setModalOpen(false);
        navigate(`/instructor/assessments/${newId}`);
      }
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const togglePublish = async (a: Assessment) => {
    try {
      await api.post(`/assessments/${a.id}/publish`, { is_published: !a.is_published });
      showToast(!a.is_published ? 'Assessment published!' : 'Assessment unpublished to draft.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const toggleRelease = async (a: Assessment) => {
    try {
      await api.post(`/assessments/${a.id}/release-results`, { results_released: !a.results_released });
      showToast(
        !a.results_released ? 'Results released! Answers now visible.' : 'Results hidden.',
        'success'
      );
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleDelete = async (a: Assessment) => {
    if (!window.confirm(`Delete draft assessment "${a.title}"?`)) return;
    try {
      await api.delete(`/assessments/${a.id}`);
      showToast('Draft assessment deleted.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const selectedCourseObj = courses.find((c) => String(c.id) === String(form.course_id));
  const pendingKeepCount = aiPending.filter((q) => !markedRejectIds.includes(q.id)).length;

  return (
    <div>
      <PageHeader
        title="Assessment Management"
        subtitle="Create scheduled MCQ exams with topic-scoped AI generation, smart reject-and-replace review, and paper preview before publishing."
        actions={
          <div className="flex items-center gap-2">
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
            >
              <option value="">All Courses</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
            </select>
            <button
              onClick={openCreate}
              className="flex items-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" /> Create Assessment
            </button>
          </div>
        }
      />

      {loading ? (
        <LoadingSpinner />
      ) : assessments.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="w-6 h-6" />}
          title="No assessments found"
          description="Create an assessment, select topics to generate AI questions, review them, preview the paper, and publish."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {assessments.map((a) => {
            const topics = safeParseTopics(a.topics_json);
            return (
              <div
                key={a.id}
                className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="indigo">{a.course_code}</Badge>
                      <Badge variant={a.is_published ? 'emerald' : 'amber'}>
                        {a.is_published ? 'Published' : 'Draft'}
                      </Badge>
                      <Badge variant={a.results_released ? 'sky' : 'slate'}>
                        {a.results_released ? 'Results Released' : 'Answers Hidden'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(a)} className="p-1.5 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-[#2563eb]" title="Edit">
                        <Pencil className="w-4 h-4" />
                      </button>
                      {!a.is_published && (
                        <button onClick={() => handleDelete(a)} className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete draft">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">{a.title}</h3>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-2">{a.description}</p>

                  {topics.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {topics.slice(0, 4).map((t) => (
                        <span key={t} className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {t}
                        </span>
                      ))}
                      {topics.length > 4 && (
                        <span className="text-[11px] text-slate-400">+{topics.length - 4} more</span>
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600 tabular-nums">
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-slate-400" /> {a.duration_minutes} mins</span>
                    <span className="flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-slate-400" /> Pass: {a.passing_marks_pct}%</span>
                    <span>{a.question_count} Qs · {a.total_marks} marks</span>
                    <span>{a.submission_count} submissions · Avg {a.avg_score}%</span>
                  </div>

                  {(a.start_date || a.end_date) && (
                    <p className="mt-2 text-[11px] text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {a.start_date ? new Date(a.start_date).toLocaleDateString() : 'Anytime'} →{' '}
                      {a.end_date ? new Date(a.end_date).toLocaleDateString() : 'No end'}
                    </p>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => togglePublish(a)}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                        a.is_published
                          ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                          : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {a.is_published ? <Lock className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                      {a.is_published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      onClick={() => toggleRelease(a)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {a.results_released ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {a.results_released ? 'Hide Keys' : 'Release'}
                    </button>
                  </div>
                  <Link
                    to={`/instructor/assessments/${a.id}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#edf5ff] px-3.5 py-1.5 text-xs font-bold text-[#2563eb] hover:bg-blue-100"
                  >
                    Submissions &amp; Qs <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Assessment Modal with Inline AI Generation, Reject-Replace & Paper Preview */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          modalStep === 'preview'
            ? 'Preview Assessment Paper Before Publishing'
            : editing
            ? 'Edit Assessment'
            : 'Create MCQ Assessment'
        }
        subtitle={
          modalStep === 'preview'
            ? 'Review every question, option, correct answer, and mark total before publishing to students.'
            : 'Select topics to unlock inline AI generation, approve/replace questions, and preview the final paper.'
        }
        size="xl"
      >
        {modalStep === 'preview' ? (
          /* ===================== STEP 2: FULL ASSESSMENT PAPER PREVIEW ===================== */
          <div className="space-y-5">
            <div className="rounded-2xl bg-gradient-to-br from-[#f4f8ff] to-indigo-50/60 border border-blue-200/70 p-5">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <Badge variant="indigo">{selectedCourseObj?.code || 'COURSE'}</Badge>
                <Badge variant="emerald">Ready to Publish</Badge>
                <Badge variant="slate">{selectedQuestionsList.length} Questions · {selectedTotalMarks} Total Marks</Badge>
              </div>
              <h3 className="text-xl font-extrabold text-slate-900">{form.title}</h3>
              {form.description && <p className="text-xs text-slate-600 mt-1">{form.description}</p>}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-3 border-t border-blue-200/50 text-xs">
                <div>
                  <p className="text-slate-500">Duration</p>
                  <p className="font-bold text-slate-900">{form.duration_minutes} mins</p>
                </div>
                <div>
                  <p className="text-slate-500">Pass Criteria</p>
                  <p className="font-bold text-slate-900">{form.passing_marks_pct}% ({form.passing_marks}m)</p>
                </div>
                <div>
                  <p className="text-slate-500">Start Date</p>
                  <p className="font-bold text-slate-900">{form.start_date || 'Immediate'}</p>
                </div>
                <div>
                  <p className="text-slate-500">End Date</p>
                  <p className="font-bold text-slate-900">{form.end_date || 'No limit'}</p>
                </div>
              </div>

              {selectedTopics.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {selectedTopics.map((t) => (
                    <span key={t} className="rounded-lg bg-white border border-blue-100 px-2 py-0.5 text-[11px] font-semibold text-[#2563eb]">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="max-h-[420px] overflow-y-auto space-y-3 pr-1">
              {selectedQuestionsList.map((q, idx) => (
                <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-extrabold text-[#2563eb] mr-1.5">Q{idx + 1}.</span>
                      <QuestionText text={q.question_text} className="text-sm font-bold text-slate-900 mt-1" />
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge variant="slate">{q.topic}</Badge>
                      <Badge variant="indigo">{q.difficulty}</Badge>
                      <Badge variant="emerald">{q.marks}m</Badge>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2 mt-2.5 text-xs">
                    {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                      const val = (q as any)[`option_${opt.toLowerCase()}`];
                      const isCorrect = q.correct_option === opt;
                      return (
                        <div
                          key={opt}
                          className={`rounded-xl border px-3 py-2 flex items-center gap-2 ${
                            isCorrect
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                              : 'bg-slate-50 border-slate-200/80 text-slate-700'
                          }`}
                        >
                          <span className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${isCorrect ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-300 text-slate-600'}`}>
                            {opt}
                          </span>
                          <span>{val}</span>
                          {isCorrect && <Check className="w-3.5 h-3.5 text-emerald-600 ml-auto shrink-0" />}
                        </div>
                      );
                    })}
                  </div>
                  {q.explanation && (
                    <p className="mt-2 text-[11px] text-slate-500 bg-slate-50 rounded-lg px-3 py-1.5">
                      <strong>Explanation:</strong> {q.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalStep('build')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Edit / Review
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleFinalSave(false)}
                  className="rounded-xl border border-blue-200 bg-[#edf5ff] px-4 py-2 text-sm font-bold text-[#2563eb] hover:bg-blue-100 disabled:opacity-60"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleFinalSave(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Globe className="w-4 h-4" /> {submitting ? 'Publishing...' : 'Confirm & Publish Paper'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ===================== STEP 1: DETAILS, TOPICS, INLINE AI & REVIEW ===================== */
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
                <select
                  required
                  disabled={Boolean(editing)}
                  value={form.course_id}
                  onChange={(e) => {
                    setForm({ ...form, course_id: e.target.value });
                    setSelectedQIds([]);
                    setSelectedTopics([]);
                    setAiPending([]);
                    setMarkedRejectIds([]);
                    setAiReplacedCount(0);
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                >
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assessment Title</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Core Java Quiz: OOP & Exceptions"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (mins)</label>
                <input type="number" min={1} max={300} required value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Passing Marks</label>
                <input type="number" min={0} step="0.5" value={form.passing_marks} onChange={(e) => setForm({ ...form, passing_marks: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pass %</label>
                <input type="number" min={0} max={100} required value={form.passing_marks_pct} onChange={(e) => setForm({ ...form, passing_marks_pct: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Selected Total</label>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-800 tabular-nums">
                  {selectedQIds.length} Qs · {selectedTotalMarks}m
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                <input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>

            {/* Multi-select Topics */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  1. Select Topics Covered ({selectedTopics.length} selected)
                </label>
                {courseTopics.length > 0 && (
                  <div className="flex items-center gap-2 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setSelectedTopics(courseTopics.map((t) => t.title))}
                      className="text-[#2563eb] hover:underline"
                    >
                      Select All
                    </button>
                    {selectedTopics.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedTopics([])}
                        className="text-slate-500 hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="max-h-28 overflow-y-auto rounded-xl border border-slate-200 p-2 flex flex-wrap gap-1.5 bg-slate-50">
                {courseTopics.length === 0 ? (
                  <span className="text-xs text-slate-400 px-1">No topics found for this course.</span>
                ) : (
                  courseTopics.map((t) => {
                    const active = selectedTopics.includes(t.title);
                    return (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() =>
                          setSelectedTopics((prev) =>
                            prev.includes(t.title) ? prev.filter((x) => x !== t.title) : [...prev, t.title]
                          )
                        }
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          active ? 'bg-[#2563eb] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-blue-50'
                        }`}
                      >
                        {t.title}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* INLINE AI QUESTION GENERATOR — Enabled strictly when 1+ topics selected! */}
            <div
              className={`rounded-2xl border p-4 transition-all ${
                selectedTopics.length > 0
                  ? 'bg-gradient-to-r from-indigo-50/80 via-blue-50/70 to-violet-50/80 border-indigo-200'
                  : 'bg-slate-50 border-dashed border-slate-200 opacity-75'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${selectedTopics.length > 0 ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
                    <Sparkles className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      2. AI Question Generator (Selected Topics)
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {selectedTopics.length > 0
                        ? `Ready to generate MCQs strictly from: ${selectedTopics.slice(0, 3).join(', ')}${selectedTopics.length > 3 ? ` +${selectedTopics.length - 3} more` : ''}`
                        : 'Select one or more topics above to unlock AI question generation.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    disabled={selectedTopics.length === 0 || aiGenerating}
                    value={aiStyle}
                    onChange={(e) => setAiStyle(e.target.value as QuestionStyleChoice)}
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold disabled:bg-slate-100"
                    title="Question variety mix"
                  >
                    <option value="MIXED">Mixed (Theory + Coding + Problem Solving)</option>
                    <option value="THEORY">Theory / Concept Only</option>
                    <option value="CODING">Coding / Output Only</option>
                    <option value="PROBLEM_SOLVING">Problem Solving Only</option>
                  </select>
                  <select
                    disabled={selectedTopics.length === 0 || aiGenerating}
                    value={aiDifficulty}
                    onChange={(e) => setAiDifficulty(e.target.value as Difficulty)}
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold disabled:bg-slate-100"
                  >
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                  <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-xl px-2 py-1">
                    <span className="text-[11px] text-slate-500">Qs:</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      disabled={selectedTopics.length === 0 || aiGenerating}
                      value={aiCount}
                      onChange={(e) => setAiCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                      className="w-12 text-xs font-bold outline-none disabled:bg-transparent"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={selectedTopics.length === 0 || aiGenerating}
                    onClick={handleGenerateForTopics}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-95 disabled:opacity-40"
                  >
                    {aiGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {aiGenerating ? 'Generating...' : 'Generate Questions'}
                  </button>
                </div>
              </div>

              {/* Live Review Queue with Approve / Reject-and-Replace */}
              {(aiPending.length > 0 || aiReplacedCount > 0) && (
                <div className="mt-4 pt-3 border-t border-indigo-200/70 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="rounded-lg bg-emerald-100 text-emerald-800 px-2.5 py-1">
                        Approved in Paper: {selectedQIds.length}
                      </span>
                      <span className="rounded-lg bg-amber-100 text-amber-800 px-2.5 py-1">
                        Pending Review: {aiPending.length}
                      </span>
                      {markedRejectIds.length > 0 && (
                        <span className="rounded-lg bg-rose-100 text-rose-800 px-2.5 py-1">
                          Marked to Reject: {markedRejectIds.length}
                        </span>
                      )}
                      {aiReplacedCount > 0 && (
                        <span className="rounded-lg bg-slate-200 text-slate-700 px-2.5 py-1">
                          Replaced so far: {aiReplacedCount}
                        </span>
                      )}
                    </div>

                    {aiPending.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        {pendingKeepCount > 0 && (
                          <button
                            type="button"
                            disabled={aiReplacing}
                            onClick={handleApproveAllPending}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Check className="w-3 h-3" /> Approve {markedRejectIds.length > 0 ? `Remaining (${pendingKeepCount})` : `All (${pendingKeepCount})`}
                          </button>
                        )}
                        {markedRejectIds.length > 0 && (
                          <button
                            type="button"
                            disabled={aiReplacing}
                            onClick={handleReplaceMarkedRejected}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            <RefreshCw className={`w-3 h-3 ${aiReplacing ? 'animate-spin' : ''}`} />
                            Replace {markedRejectIds.length} Rejected
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={aiReplacing}
                          onClick={handleRejectAllPending}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3 h-3 ${aiReplacing ? 'animate-spin' : ''}`} />
                          Reject All &amp; Regenerate {aiPending.length}
                        </button>
                      </div>
                    )}
                  </div>

                  {aiPending.length === 0 ? (
                    <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                      All generated questions have been reviewed and approved — no additional generation needed!
                    </p>
                  ) : (
                    <div className="max-h-60 overflow-y-auto space-y-2.5 pr-1">
                      {aiPending.map((q, idx) => {
                        const isMarked = markedRejectIds.includes(q.id);
                        const busy = reviewingId === q.id || aiReplacing;
                        return (
                          <div
                            key={q.id}
                            className={`rounded-xl border p-3 text-xs transition-colors ${
                              isMarked
                                ? 'bg-rose-50/70 border-rose-300'
                                : 'bg-white border-indigo-100'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                  <Badge variant="indigo">Pending #{idx + 1}</Badge>
                                  <Badge variant="slate">{q.topic}</Badge>
                                  <Badge variant="amber">{q.difficulty} · {q.marks}m</Badge>
                                </div>
                                <QuestionText text={q.question_text} className="font-bold text-slate-900" />
                                <div className="grid sm:grid-cols-2 gap-1 mt-1.5 text-[11px]">
                                  {(['A', 'B', 'C', 'D'] as const).map((opt) => (
                                    <p
                                      key={opt}
                                      className={
                                        q.correct_option === opt
                                          ? 'font-bold text-emerald-700'
                                          : 'text-slate-600'
                                      }
                                    >
                                      {opt}) {(q as any)[`option_${opt.toLowerCase()}`]}
                                      {q.correct_option === opt ? ' ✓' : ''}
                                    </p>
                                  ))}
                                </div>
                              </div>
                              <div className="flex sm:flex-col gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleApproveOne(q)}
                                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3" /> Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleRejectAndReplaceOne(q)}
                                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                >
                                  <RefreshCw className="w-3 h-3" /> Reject &amp; Replace
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => toggleMarkReject(q.id)}
                                  className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                                    isMarked
                                      ? 'bg-rose-600 border-rose-600 text-white'
                                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                  }`}
                                >
                                  <X className="w-3 h-3" /> {isMarked ? 'Unmark' : 'Batch Reject'}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Approved Questions Checklist */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  3. Approved Questions Selected for Paper ({selectedQIds.length} selected / {visibleBankQuestions.length} shown)
                </label>
                {selectedTopics.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllBankQs((v) => !v)}
                    className="text-[11px] font-semibold text-[#2563eb] hover:underline"
                  >
                    {showAllBankQs ? 'Filter by selected topics' : `Show all ${approvedQuestions.length} course Qs`}
                  </button>
                )}
              </div>
              {visibleBankQuestions.length === 0 ? (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
                  No approved questions match these topics yet. Use the AI Question Generator above and approve questions to add them here!
                </p>
              ) : (
                <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
                  {visibleBankQuestions.map((q) => {
                    const checked = selectedQIds.includes(q.id);
                    return (
                      <label
                        key={q.id}
                        className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs cursor-pointer ${
                          checked ? 'bg-[#edf5ff] border-blue-400' : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedQIds((prev) =>
                              prev.includes(q.id) ? prev.filter((x) => x !== q.id) : [...prev, q.id]
                            )
                          }
                          className="mt-0.5"
                        />
                        <div className="flex-1 min-w-0">
                          <QuestionText text={q.question_text} className="font-semibold text-slate-900" />
                          <p className="text-[11px] text-slate-500 mt-1">
                            {q.topic} · {q.difficulty} · {q.marks} marks {q.is_ai_generated ? '· AI Approved' : '· Manual'}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
                Cancel
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleFinalSave(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  onClick={goToPreview}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-5 py-2 text-sm font-bold text-white hover:bg-blue-700"
                >
                  <FileText className="w-4 h-4" /> Preview Paper &amp; Publish
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
