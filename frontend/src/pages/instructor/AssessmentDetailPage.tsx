import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Globe,
  Lock,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Question } from '../../types';
import { Badge, LoadingSpinner, Modal, PageHeader } from '../../components/ui';
import { QuestionText } from '../../components/QuestionText';

export const AssessmentDetailPage: React.FC = () => {
  const { id } = useParams();
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [availableQuestions, setAvailableQuestions] = useState<Question[]>([]);
  const [selectedQIds, setSelectedQIds] = useState<number[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/assessments/${id}`);
      setData(res.data);
      const qRes = await api.get('/questions', {
        params: { course_id: res.data.assessment.course_id, status: 'APPROVED' },
      });
      setAvailableQuestions(qRes.data.questions);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const togglePublish = async () => {
    try {
      await api.post(`/assessments/${id}/publish`, {
        is_published: !data.assessment.is_published,
      });
      showToast(
        !data.assessment.is_published ? 'Assessment published to enrolled students!' : 'Assessment unpublished.',
        'success'
      );
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const toggleRelease = async () => {
    try {
      await api.post(`/assessments/${id}/release-results`, {
        results_released: !data.assessment.results_released,
      });
      showToast(
        !data.assessment.results_released
          ? 'Results released! Correct answers are now visible.'
          : 'Results hidden! Correct answers concealed.',
        'success'
      );
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const attachSelected = async () => {
    if (selectedQIds.length === 0) return;
    try {
      const res = await api.post(`/assessments/${id}/questions`, { question_ids: selectedQIds });
      showToast(`Added ${res.data.addedCount} approved question(s).`, 'success');
      setSelectedQIds([]);
      setPickerOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const removeQuestion = async (qId: number) => {
    try {
      await api.delete(`/assessments/${id}/questions/${qId}`);
      showToast('Question removed.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const { assessment, questions, submissions } = data;
  const linkedSet = new Set(questions.map((q: any) => Number(q.id)));
  const pickable = availableQuestions.filter((q) => !linkedSet.has(Number(q.id)));

  return (
    <div>
      <Link to="/instructor/assessments" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600 mb-3">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Assessments
      </Link>

      <PageHeader
        title={assessment.title}
        subtitle={`${assessment.course_code} — ${assessment.course_title} · ${assessment.duration_minutes} min · Pass ${assessment.passing_marks_pct}% · Total ${assessment.total_marks} marks`}
        actions={
          <>
            <button
              onClick={toggleRelease}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {assessment.results_released ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {assessment.results_released ? 'Hide Answers' : 'Release Results'}
            </button>
            <button
              onClick={togglePublish}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                assessment.is_published ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {assessment.is_published ? <Lock className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
              {assessment.is_published ? 'Unpublish' : 'Publish Assessment'}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Attached Questions ({questions.length})
            </h2>
            <button
              onClick={() => setPickerOpen(true)}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="w-3.5 h-3.5" /> Add Approved Questions
            </button>
          </div>
          {questions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No questions attached yet. Add approved questions from your question bank.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {questions.map((q: any, idx: number) => (
                <div key={q.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <span className="text-xs font-bold text-slate-400">Q{idx + 1}</span>
                      <Badge variant="sky">{q.topic}</Badge>
                      <Badge variant="slate">{q.difficulty} · {q.assigned_marks}m</Badge>
                      {q.is_ai_generated && <Badge variant="violet">AI</Badge>}
                      <Badge variant="emerald">{q.status}</Badge>
                    </div>
                    <QuestionText text={q.question_text} className="text-sm font-semibold text-slate-900" />
                    <p className="text-xs text-emerald-700 mt-1 font-medium">
                      Correct Answer: {q.correct_option}
                    </p>
                  </div>
                  <button
                    onClick={() => removeQuestion(q.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs h-fit">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              Submissions ({submissions.length})
            </h2>
          </div>
          {submissions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No student attempts yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {submissions.map((s: any) => (
                <Link
                  key={s.attempt_id}
                  to={`/attempts/${s.attempt_id}/result`}
                  className="px-5 py-3.5 flex items-center justify-between hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{s.student_name}</p>
                    <p className="text-xs text-slate-500">{s.status}</p>
                  </div>
                  <Badge variant={s.status === 'IN_PROGRESS' ? 'amber' : s.passed ? 'emerald' : 'rose'}>
                    {s.status === 'IN_PROGRESS' ? 'In Progress' : `${s.percentage}%`}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Attach Approved Questions" size="xl">
        <p className="text-xs text-slate-500 mb-3">
          Only <strong>APPROVED</strong> questions for {assessment.course_code} are shown here. Pending AI questions must be approved in the Question Bank first.
        </p>
        {pickable.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            No additional approved questions available for this course.
          </p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {pickable.map((q) => {
              const checked = selectedQIds.includes(q.id);
              return (
                <label
                  key={q.id}
                  className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer ${
                    checked ? 'bg-indigo-50 border-indigo-400' : 'bg-white border-slate-200 hover:bg-slate-50'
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
                    className="mt-1"
                  />
                  <div className="text-sm">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="sky">{q.topic}</Badge>
                      <Badge variant="slate">{q.difficulty} · {q.marks}m</Badge>
                      {q.is_ai_generated && <Badge variant="violet">AI</Badge>}
                    </div>
                    <QuestionText text={q.question_text} className="font-medium text-slate-900" />
                  </div>
                </label>
              );
            })}
          </div>
        )}
        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-slate-100">
          <button onClick={() => setPickerOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
            Cancel
          </button>
          <button
            onClick={attachSelected}
            disabled={selectedQIds.length === 0}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            Attach Selected ({selectedQIds.length})
          </button>
        </div>
      </Modal>
    </div>
  );
};
