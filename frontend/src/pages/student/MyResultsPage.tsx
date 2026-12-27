import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Eye, Lock } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Badge, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';

function parseTopics(raw?: string): string {
  if (!raw) return 'General';
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.length > 0 ? arr.slice(0, 2).join(', ') + (arr.length > 2 ? ` +${arr.length - 2}` : '') : 'General';
  } catch {
    return 'General';
  }
}

export const MyResultsPage: React.FC = () => {
  const { showToast } = useToast();
  const [attempts, setAttempts] = useState<any[]>([]);
  const [tab, setTab] = useState<'assessments' | 'courses'>('assessments');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/attempts/my')
      .then((res) => setAttempts(res.data.attempts))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const submitted = attempts.filter((a) => a.status === 'SUBMITTED' || a.status === 'AUTO_SUBMITTED');

  // Aggregate course-wise results
  const courseMap = new Map<
    number,
    { course_id: number; course_code: string; course_title: string; attempts: number; passed: number; earned: number; total: number; pctSum: number }
  >();
  for (const a of submitted) {
    const cur = courseMap.get(a.course_id) || {
      course_id: a.course_id,
      course_code: a.course_code,
      course_title: a.course_title,
      attempts: 0,
      passed: 0,
      earned: 0,
      total: 0,
      pctSum: 0,
    };
    cur.attempts += 1;
    if (a.passed) cur.passed += 1;
    cur.earned += Number(a.score_obtained || 0);
    cur.total += Number(a.total_marks || 0);
    cur.pctSum += Number(a.percentage || 0);
    courseMap.set(a.course_id, cur);
  }
  const courseResults = Array.from(courseMap.values()).map((c) => ({
    ...c,
    avg_pct: c.attempts > 0 ? Math.round((c.pctSum / c.attempts) * 10) / 10 : 0,
  }));

  return (
    <div>
      <PageHeader
        title="My Results"
        subtitle="View your assessment-wise results, course-wise summary, history, and answer review when released by the instructor."
      />

      <div className="flex gap-2 mb-5">
        <button
          onClick={() => setTab('assessments')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'assessments' ? 'bg-[#2563eb] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Assessment-Wise Results ({submitted.length})
        </button>
        <button
          onClick={() => setTab('courses')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'courses' ? 'bg-[#2563eb] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Course-Wise Results ({courseResults.length})
        </button>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : submitted.length === 0 ? (
        <EmptyState
          icon={<Award className="w-6 h-6" />}
          title="No submitted assessments yet"
          description="Complete a published assessment to see your automatically calculated results here."
          action={
            <Link to="/student/assessments" className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white">
              Go to Assessments
            </Link>
          }
        />
      ) : tab === 'assessments' ? (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Assessment</th>
                  <th className="px-5 py-3 font-semibold">Course</th>
                  <th className="px-5 py-3 font-semibold">Topic(s)</th>
                  <th className="px-5 py-3 font-semibold text-right">Marks</th>
                  <th className="px-5 py-3 font-semibold text-right">%</th>
                  <th className="px-5 py-3 font-semibold text-center">Status</th>
                  <th className="px-5 py-3 font-semibold">Submitted</th>
                  <th className="px-5 py-3 font-semibold text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submitted.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{a.assessment_title}</td>
                    <td className="px-5 py-3.5">
                      <Badge variant="indigo">{a.course_code}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">{parseTopics(a.topics_json)}</td>
                    <td className="px-5 py-3.5 text-right tabular-nums font-medium">
                      {a.score_obtained} / {a.total_marks}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums font-bold">{a.percentage}%</td>
                    <td className="px-5 py-3.5 text-center">
                      <Badge variant={a.passed ? 'emerald' : 'rose'}>{a.passed ? 'PASS' : 'FAIL'}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {a.submitted_at ? new Date(a.submitted_at).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        to={`/attempts/${a.id}/result`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#edf5ff] px-2.5 py-1 text-xs font-bold text-[#2563eb] hover:bg-blue-100"
                      >
                        {a.results_released ? <><Eye className="w-3 h-3" /> Review</> : <><Lock className="w-3 h-3" /> Summary</>}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {courseResults.map((c) => (
            <div key={c.course_id} className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)]">
              <div className="flex items-center justify-between mb-2">
                <Badge variant="indigo">{c.course_code}</Badge>
                <Badge variant={c.avg_pct > 50 ? 'emerald' : 'rose'}>Avg {c.avg_pct}%</Badge>
              </div>
              <h3 className="text-lg font-bold text-slate-900">{c.course_title}</h3>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xl font-extrabold text-slate-900 tabular-nums">{c.attempts}</p>
                  <p className="text-[11px] text-slate-500">Attempts</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3">
                  <p className="text-xl font-extrabold text-emerald-700 tabular-nums">{c.passed}</p>
                  <p className="text-[11px] text-emerald-700">Passed</p>
                </div>
                <div className="rounded-xl bg-sky-50 p-3">
                  <p className="text-xl font-extrabold text-sky-700 tabular-nums">{c.earned}/{c.total}</p>
                  <p className="text-[11px] text-sky-700">Total Marks</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
