import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Lightbulb,
  CheckCircle2,
  BookOpen,
  ExternalLink,
  Download,
  HelpCircle,
} from 'lucide-react';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { OptionKey, Recommendation } from '../../types';
import { Badge, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';
import { QuestionText } from '../../components/QuestionText';

export const RecommendationsPage: React.FC = () => {
  const { showToast } = useToast();
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [includeResolved, setIncludeResolved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [practicePicks, setPracticePicks] = useState<Record<number, OptionKey>>({});

  useEffect(() => {
    setLoading(true);
    api
      .get('/analytics/student/recommendations', {
        params: { include_resolved: includeResolved },
      })
      .then((res) => setRecs(res.data.recommendations))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [includeResolved, showToast]);

  return (
    <div>
      <PageHeader
        title="Learning Recommendations"
        subtitle="Automatically triggered whenever a topic score is 50% or below. Includes instructor materials & interactive practice questions."
        actions={
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={includeResolved}
              onChange={(e) => setIncludeResolved(e.target.checked)}
            />
            Show resolved (&gt;50%)
          </label>
        }
      />

      {loading ? (
        <LoadingSpinner />
      ) : recs.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-6 h-6 text-emerald-500" />}
          title="All topics above 50%!"
          description="You currently have no weak topics requiring remediation. Keep up the great work!"
        />
      ) : (
        <div className="space-y-5">
          {recs.map((r) => (
            <div
              key={r.id}
              className={`bg-white rounded-3xl border p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] ${
                r.is_resolved ? 'border-emerald-200 opacity-85' : 'border-rose-200/80'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1.5">
                    <Badge variant="indigo">{r.course_code}</Badge>
                    {r.is_resolved ? (
                      <Badge variant="emerald">Improved (&gt;50%)</Badge>
                    ) : (
                      <Badge variant={r.priority === 'CRITICAL' ? 'rose' : r.priority === 'HIGH' ? 'amber' : 'sky'}>
                        {r.priority} PRIORITY
                      </Badge>
                    )}
                    <span className="text-xs text-slate-500">{r.course_title}</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Lightbulb className={`w-5 h-5 ${r.is_resolved ? 'text-emerald-500' : 'text-amber-500'}`} />
                    {r.topic}
                  </h2>
                </div>
                <div className="text-right">
                  <p className={`text-2xl font-extrabold tabular-nums ${r.is_resolved ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {r.score_pct}%
                  </p>
                  <p className="text-[11px] text-slate-400">Goal: &gt;50%</p>
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed mb-4">{r.message}</p>

              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden mb-5">
                <div
                  className={`h-full rounded-full ${r.is_resolved ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  style={{ width: `${Math.min(100, Math.max(3, r.score_pct))}%` }}
                />
              </div>

              {/* Recommended Learning Materials */}
              <div className="mb-4">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">
                  Recommended Learning Materials
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/student/materials?course_id=${r.course_id}&topic=${encodeURIComponent(r.topic)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <BookOpen className="w-3.5 h-3.5" /> Open Topic Materials
                  </Link>
                  {r.recommended_materials?.map((m) => (
                    <a
                      key={m.id}
                      href={getDownloadUrl(`/materials/${m.id}/download`)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      <Download className="w-3.5 h-3.5" /> {m.title} ({m.material_type})
                    </a>
                  ))}
                  {r.external_url && (
                    <a
                      href={r.external_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> External Resource
                    </a>
                  )}
                </div>
              </div>

              {/* Recommended Practice Questions (Self-Check) */}
              {r.practice_questions && r.practice_questions.length > 0 && !r.is_resolved && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5 text-[#2563eb]" />
                    Recommended Practice Questions ({r.practice_questions.length})
                  </p>
                  <div className="space-y-3">
                    {r.practice_questions.map((pq) => {
                      const picked = practicePicks[pq.id];
                      const isRight = picked && picked === pq.correct_option;
                      return (
                        <div key={pq.id} className="rounded-2xl bg-[#f8fbff] border border-slate-200/70 p-4">
                          <div className="flex items-center gap-2 mb-1.5">
                            <Badge variant="slate">{pq.difficulty}</Badge>
                            <span className="text-[11px] font-semibold text-slate-500">Self-Practice</span>
                          </div>
                          <QuestionText text={pq.question_text} className="text-sm font-semibold text-slate-900 mb-2.5" />
                          <div className="grid sm:grid-cols-2 gap-2 text-xs">
                            {(['A', 'B', 'C', 'D'] as OptionKey[]).map((key) => {
                              const text = pq[`option_${key.toLowerCase()}` as 'option_a' | 'option_b' | 'option_c' | 'option_d'];
                              let cls = 'bg-white border-slate-200 text-slate-700 hover:border-blue-300';
                              if (picked === key && isRight) cls = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold';
                              else if (picked === key && !isRight) cls = 'bg-rose-50 border-rose-400 text-rose-900 font-semibold';
                              else if (picked && key === pq.correct_option) cls = 'bg-emerald-50/70 border-emerald-300 text-emerald-900';

                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => setPracticePicks((prev) => ({ ...prev, [pq.id]: key }))}
                                  className={`text-left rounded-xl border px-3 py-2 transition-colors ${cls}`}
                                >
                                  <strong className="mr-1.5">{key}.</strong>{text}
                                </button>
                              );
                            })}
                          </div>
                          {picked && (
                            <p className={`mt-2.5 text-xs rounded-xl px-3 py-2 ${isRight ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
                              <strong>{isRight ? 'Correct!' : `Correct answer: ${pq.correct_option}.`}</strong>{' '}
                              {pq.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
