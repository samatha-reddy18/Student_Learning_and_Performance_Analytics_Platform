import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lightbulb, CheckCircle2, BookOpen, ExternalLink, Download } from 'lucide-react';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Recommendation } from '../../types';
import { Badge, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';

export const RecommendationsPage: React.FC = () => {
  const { showToast } = useToast();
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [includeResolved, setIncludeResolved] = useState(false);
  const [loading, setLoading] = useState(true);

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
        title="Personalized Learning Recommendations"
        subtitle="Automatically generated from actual assessment records whenever a topic score falls below 50%."
        actions={
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={includeResolved}
              onChange={(e) => setIncludeResolved(e.target.checked)}
            />
            Show resolved topics
          </label>
        }
      />

      {loading ? (
        <LoadingSpinner />
      ) : recs.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-6 h-6 text-emerald-500" />}
          title="All topics above 50% mastery!"
          description="You currently have no flagged weak topics. Keep attempting assessments to continuously track your mastery."
        />
      ) : (
        <div className="space-y-4">
          {recs.map((r) => (
            <div
              key={r.id}
              className={`bg-white rounded-2xl border p-6 shadow-xs ${
                r.is_resolved ? 'border-emerald-200 opacity-80' : 'border-rose-200/80'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1.5">
                    <Badge variant="indigo">{r.course_code}</Badge>
                    {r.is_resolved ? (
                      <Badge variant="emerald">Resolved (&ge;50%)</Badge>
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
                  <p className="text-[11px] text-slate-400">Target: &ge;50%</p>
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed mb-4">{r.message}</p>

              {/* Progress bar toward 50% threshold */}
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden mb-4 relative">
                <div
                  className={`h-full rounded-full ${r.is_resolved ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  style={{ width: `${Math.min(100, Math.max(2, r.score_pct))}%` }}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  to={`/student/courses/${r.course_id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Open Course Materials
                </Link>
                {r.material_id && (
                  <a
                    href={getDownloadUrl(`/materials/${r.material_id}/download`)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    <Download className="w-3.5 h-3.5" /> Download: {r.material_title}
                  </a>
                )}
                {r.external_url && (
                  <a
                    href={r.external_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Reference Link
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
