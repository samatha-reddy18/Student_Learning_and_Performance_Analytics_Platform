import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Lock,
  ArrowLeft,
  Lightbulb,
  Printer,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { Badge, LoadingSpinner, PageHeader } from '../../components/ui';
import { QuestionText } from '../../components/QuestionText';
import { OptionKey } from '../../types';

export const AssessmentResultPage: React.FC = () => {
  const { attemptId } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/attempts/${attemptId}/result`)
      .then((res) => setData(res.data))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [attemptId, showToast]);

  if (loading) return <LoadingSpinner label="Loading assessment result..." />;
  if (!data) return null;

  const { attempt, answersVisible, topicBreakdown, questions } = data;
  const backLink = user?.role === 'STUDENT' ? '/student/assessments' : '/dashboard';

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-3 no-print">
        <Link to={backLink} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600">
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </Link>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Printer className="w-3.5 h-3.5" /> Print Result
        </button>
      </div>

      <PageHeader
        title={attempt.assessment_title}
        subtitle={`${attempt.course_code} — ${attempt.course_title} · Student: ${attempt.student_name} (${attempt.roll_number || attempt.student_email})`}
      />

      {/* Result Summary Banner */}
      <div
        className={`rounded-2xl border p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          attempt.passed
            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
            : 'bg-rose-50 border-rose-200 text-rose-950'
        }`}
      >
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant={attempt.passed ? 'emerald' : 'rose'}>
              {attempt.passed ? 'PASSED' : 'NEEDS IMPROVEMENT'}
            </Badge>
            <Badge variant="slate">{attempt.status.replace('_', ' ')}</Badge>
          </div>
          <p className="text-3xl font-extrabold tabular-nums mt-1">
            {attempt.score_obtained} / {attempt.total_marks} ({attempt.percentage}%)
          </p>
          <p className="text-xs opacity-80 mt-1">
            Passing threshold: {attempt.passing_marks_pct}% · Submitted{' '}
            {attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleString() : '-'}
          </p>
        </div>

        {user?.role === 'STUDENT' && (
          <Link
            to="/student/recommendations"
            className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 no-print shrink-0"
          >
            <Lightbulb className="w-4 h-4 text-amber-500" /> View Recommendations
          </Link>
        )}
      </div>

      {/* Business Rule Enforcement Banner when results_released === false */}
      {!answersVisible ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center mb-6">
          <Lock className="w-10 h-10 text-amber-600 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-amber-950">Correct Answers Are Hidden</h2>
          <p className="text-sm text-amber-800 max-w-lg mx-auto mt-1">
            Your instructor has not released the official answer key for this assessment yet. In compliance with academic policy, correct options, explanations, and topic diagnostics remain concealed until results are officially released.
          </p>
        </div>
      ) : (
        <>
          {topicBreakdown.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs mb-6">
              <h2 className="text-base font-bold text-slate-900 mb-1">Topic-Wise Breakdown</h2>
              <p className="text-xs text-slate-500 mb-4">Any topic below 50% automatically generates a personalized learning recommendation.</p>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topicBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="topic" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(val: any) => [`${val}%`, 'Score']} />
                    <ReferenceLine y={50} stroke="#f43f5e" strokeDasharray="5 5" />
                    <Bar dataKey="score_pct" radius={[8, 8, 0, 0]} maxBarSize={52}>
                      {topicBreakdown.map((t: any, idx: number) => (
                        <Cell key={idx} fill={t.score_pct < 50 ? '#ef4444' : t.score_pct < 75 ? '#f59e0b' : '#10b981'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900">Question-by-Question Review</h2>
            {questions.map((q: any, idx: number) => (
              <div key={q.question_id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                <div className="flex items-start justify-between gap-2 mb-2.5 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-400">Q{idx + 1}</span>
                    <Badge variant="sky">{q.topic}</Badge>
                    <Badge variant="slate">{q.difficulty}</Badge>
                  </div>
                  <Badge variant={q.is_correct ? 'emerald' : 'rose'}>
                    {q.is_correct ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    {q.marks_awarded} / {q.max_marks} marks
                  </Badge>
                </div>

                <QuestionText text={q.question_text} className="font-semibold text-slate-900 mb-3" />
                <div className="grid sm:grid-cols-2 gap-2 text-sm mb-3">
                  {(['A', 'B', 'C', 'D'] as OptionKey[]).map((key) => {
                    const text = q[`option_${key.toLowerCase()}`];
                    const isSelected = q.selected_option === key;
                    const isCorrect = q.correct_option === key;
                    let cls = 'bg-slate-50 border-slate-200 text-slate-700';
                    if (isCorrect) cls = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold';
                    else if (isSelected && !isCorrect) cls = 'bg-rose-50 border-rose-400 text-rose-900';

                    return (
                      <div key={key} className={`rounded-xl border px-3 py-2 flex items-start justify-between gap-2 ${cls}`}>
                        <span><strong className="mr-1.5">{key}.</strong>{text}</span>
                        {isCorrect && <span className="text-[10px] font-bold uppercase shrink-0">Correct</span>}
                        {isSelected && !isCorrect && <span className="text-[10px] font-bold uppercase shrink-0">Your pick</span>}
                      </div>
                    );
                  })}
                </div>
                {q.explanation && (
                  <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100">
                    <strong>Explanation:</strong> {q.explanation}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
