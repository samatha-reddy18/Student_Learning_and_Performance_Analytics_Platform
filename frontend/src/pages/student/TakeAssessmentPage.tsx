import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Clock, ShieldAlert, CheckCircle2, Loader2, Send } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSpinner } from '../../components/ui';
import { QuestionText } from '../../components/QuestionText';
import { OptionKey } from '../../types';

interface QuizQuestion {
  id: number;
  topic: string;
  difficulty: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  marks: number;
}

export const TakeAssessmentPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [attemptId, setAttemptId] = useState<number | null>(null);
  const [assessment, setAssessment] = useState<any>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, OptionKey | null>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [conflictAttemptId, setConflictAttemptId] = useState<number | null>(null);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);

  // Authoritative server expiry offset to guarantee persistent accurate countdown across refreshes!
  const expiresAtMsRef = useRef<number>(0);
  const clockOffsetRef = useRef<number>(0);
  const autoSubmitFiredRef = useRef<boolean>(false);

  const handleSubmit = useCallback(
    async (isAuto = false) => {
      if (!attemptId || submitting) return;
      if (!isAuto) {
        const answeredCount = Object.values(answers).filter(Boolean).length;
        if (
          !window.confirm(
            `Submit assessment now? You answered ${answeredCount} of ${questions.length} questions. Submissions cannot be undone.`
          )
        ) {
          return;
        }
      }

      setSubmitting(true);
      try {
        const formatted = Object.entries(answers).map(([qId, opt]) => ({
          question_id: Number(qId),
          selected_option: opt,
        }));
        await api.post(`/attempts/${attemptId}/submit`, {
          answers: formatted,
          autoSubmitted: isAuto,
        });
        showToast(
          isAuto ? 'Time is up! Assessment auto-submitted and graded.' : 'Assessment submitted and graded!',
          'success'
        );
        navigate(`/attempts/${attemptId}/result`, { replace: true });
      } catch (err: any) {
        showToast(getApiError(err), 'error');
        if (err?.response?.status === 409) {
          navigate(`/attempts/${attemptId}/result`, { replace: true });
        }
      } finally {
        setSubmitting(false);
      }
    },
    [attemptId, answers, navigate, questions.length, showToast, submitting]
  );

  // Start or resume attempt from authoritative server state
  useEffect(() => {
    const startOrResume = async () => {
      setLoading(true);
      try {
        const res = await api.post(`/attempts/start/${id}`);
        setAttemptId(res.data.attempt.id);
        setAssessment(res.data.assessment);
        setQuestions(res.data.questions);
        setAnswers(res.data.savedAnswers || {});

        const serverNow = new Date(res.data.serverNow).getTime();
        const expiresAt = new Date(res.data.attempt.expires_at).getTime();
        clockOffsetRef.current = serverNow - Date.now();
        expiresAtMsRef.current = expiresAt;
        const left = Math.max(0, Math.floor((expiresAt - serverNow) / 1000));
        setRemainingSeconds(left);
      } catch (err: any) {
        const msg = getApiError(err);
        if (err?.response?.status === 409 && err?.response?.data?.attemptId) {
          setConflictAttemptId(err.response.data.attemptId);
          setConflictMessage(msg);
        } else {
          showToast(msg, 'error');
          navigate('/student/assessments');
        }
      } finally {
        setLoading(false);
      }
    };
    startOrResume();
  }, [id, navigate, showToast]);

  // Persistent timer ticker synced against server expires_at
  useEffect(() => {
    if (!attemptId || !expiresAtMsRef.current) return;

    const tick = () => {
      const estimatedServerNow = Date.now() + clockOffsetRef.current;
      const secs = Math.max(0, Math.floor((expiresAtMsRef.current - estimatedServerNow) / 1000));
      setRemainingSeconds(secs);
      if (secs === 0 && !autoSubmitFiredRef.current) {
        autoSubmitFiredRef.current = true;
        handleSubmit(true);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [attemptId, handleSubmit]);

  const selectOption = async (questionId: number, option: OptionKey) => {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
    if (!attemptId) return;
    setSaving(true);
    try {
      await api.put(`/attempts/${attemptId}/answer`, {
        question_id: questionId,
        selected_option: option,
      });
    } catch (err: any) {
      if (err?.response?.status === 409) {
        showToast(getApiError(err), 'error');
        navigate(`/attempts/${attemptId}/result`, { replace: true });
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Syncing assessment session & timer..." />;

  if (conflictAttemptId) {
    return (
      <div className="max-w-lg mx-auto mt-12 bg-white rounded-2xl border border-amber-200 p-8 text-center shadow-sm">
        <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-slate-900">Already Submitted</h2>
        <p className="text-sm text-slate-600 mt-2">{conflictMessage}</p>
        <button
          onClick={() => navigate(`/attempts/${conflictAttemptId}/result`)}
          className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          View Your Result
        </button>
      </div>
    );
  }

  if (!assessment || questions.length === 0) return null;

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isUrgent = remainingSeconds <= 120;
  const currentQ = questions[currentIdx];
  const answeredCount = Object.values(answers).filter(Boolean).length;

  return (
    <div className="max-w-5xl mx-auto">
      {/* Sticky Exam Header */}
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border border-slate-200 rounded-2xl p-4 mb-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="indigo">{assessment.course_code}</Badge>
            <span className="text-xs text-slate-500">
              {saving ? 'Auto-saving...' : 'Progress auto-saved · Refresh safe'}
            </span>
          </div>
          <h1 className="text-lg font-bold text-slate-900 mt-1">{assessment.title}</h1>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-2 rounded-xl px-4 py-2 font-mono text-lg font-bold tabular-nums border ${
              isUrgent
                ? 'bg-rose-50 border-rose-300 text-rose-700 animate-pulse'
                : 'bg-slate-900 border-slate-900 text-white'
            }`}
          >
            <Clock className="w-5 h-5" />
            {formattedTime}
          </div>
          <button
            onClick={() => handleSubmit(false)}
            disabled={submitting}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Submit
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Question Card */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="sky">Question {currentIdx + 1} of {questions.length}</Badge>
              <Badge variant="slate">{currentQ.topic}</Badge>
              <Badge variant="slate">{currentQ.difficulty} · {currentQ.marks} marks</Badge>
            </div>
          </div>

          <QuestionText
            text={currentQ.question_text}
            className="text-lg font-semibold text-slate-900 leading-relaxed mb-6"
          />

          <div className="space-y-3">
            {(['A', 'B', 'C', 'D'] as OptionKey[]).map((key) => {
              const text = currentQ[`option_${key.toLowerCase()}` as keyof QuizQuestion] as string;
              const selected = answers[currentQ.id] === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => selectOption(currentQ.id, key)}
                  className={`w-full text-left rounded-xl border-2 px-4 py-3.5 flex items-start gap-3 transition-all ${
                    selected
                      ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 font-medium shadow-xs'
                      : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                      selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {key}
                  </span>
                  <span className="pt-0.5 text-sm sm:text-base">{text}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between">
            <button
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Previous
            </button>
            {currentIdx < questions.length - 1 ? (
              <button
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Next Question
              </button>
            ) : (
              <button
                onClick={() => handleSubmit(false)}
                disabled={submitting}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Finish &amp; Submit
              </button>
            )}
          </div>
        </div>

        {/* Question Palette */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs h-fit">
          <p className="text-sm font-bold text-slate-900 mb-1">Question Palette</p>
          <p className="text-xs text-slate-500 mb-4 tabular-nums">
            {answeredCount} of {questions.length} answered
          </p>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isAnswered = Boolean(answers[q.id]);
              const isActive = idx === currentIdx;
              return (
                <button
                  key={q.id}
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-9 rounded-lg text-xs font-bold transition-all ${
                    isActive
                      ? 'ring-2 ring-indigo-600 ring-offset-1 bg-indigo-600 text-white'
                      : isAnswered
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>You may safely refresh this page — your timer and saved answers persist from the server.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
