import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, CheckCircle2, Lock, ClipboardList, Calendar } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Assessment } from '../../types';
import { Badge, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';

function parseTopics(raw?: string): string[] {
  if (!raw) return [];
  try {
    const p = JSON.parse(raw);
    return Array.isArray(p) ? p : [];
  } catch {
    return [];
  }
}

export const StudentAssessmentsPage: React.FC = () => {
  const { showToast } = useToast();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/assessments')
      .then((res) => setAssessments(res.data.assessments))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div>
      <PageHeader
        title="Assessments"
        subtitle="Only published assessments from your enrolled courses appear here. Timers continue after page refresh and duplicate submissions are blocked."
      />

      {loading ? (
        <LoadingSpinner />
      ) : assessments.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="w-6 h-6" />}
          title="No published assessments"
          description="Published assessments for your enrolled courses will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {assessments.map((a) => {
            const done = a.attempt_status === 'SUBMITTED' || a.attempt_status === 'AUTO_SUBMITTED';
            const inProgress = a.attempt_status === 'IN_PROGRESS';
            const topics = parseTopics(a.topics_json);
            const passingMarks =
              a.passing_marks && Number(a.passing_marks) > 0
                ? `${a.passing_marks} marks (${a.passing_marks_pct}%)`
                : `${a.passing_marks_pct}%`;

            return (
              <div
                key={a.id}
                className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 mb-2.5 flex-wrap">
                    <Badge variant="indigo">{a.course_code}</Badge>
                    {done && (
                      <Badge variant={a.passed ? 'emerald' : 'rose'}>
                        {a.passed ? 'Passed' : 'Failed'} · {a.percentage}%
                      </Badge>
                    )}
                    {inProgress && <Badge variant="amber">In Progress (Timer Active)</Badge>}
                    {!done && !inProgress && <Badge variant="sky">Available</Badge>}
                    {!a.results_released && (
                      <Badge variant="slate"><Lock className="w-3 h-3" /> Answers Hidden</Badge>
                    )}
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">{a.title}</h3>
                  <p className="text-xs font-medium text-slate-500 mt-0.5">{a.course_title}</p>
                  <p className="mt-2 text-xs text-slate-500 line-clamp-2">{a.description}</p>

                  {topics.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {topics.slice(0, 4).map((t) => (
                        <span key={t} className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {t}
                        </span>
                      ))}
                      {topics.length > 4 && <span className="text-[11px] text-slate-400">+{topics.length - 4} more</span>}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600 tabular-nums">
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-slate-400" /> {a.duration_minutes} mins</span>
                    <span>{a.question_count} Qs · {a.total_marks} marks</span>
                    <span className="flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-slate-400" /> Pass: {passingMarks}</span>
                  </div>

                  <p className="mt-2 text-[11px] text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Availability: {a.start_date ? new Date(a.start_date).toLocaleDateString() : 'Open now'} →{' '}
                    {a.end_date ? new Date(a.end_date).toLocaleDateString() : a.due_date ? new Date(a.due_date).toLocaleDateString() : 'No deadline'}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  {done ? (
                    <Link
                      to={`/attempts/${a.attempt_id}/result`}
                      className="block w-full text-center rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      View Result {a.results_released ? '& Answer Review' : '(Summary Only)'}
                    </Link>
                  ) : (
                    <Link
                      to={`/student/assessments/${a.id}/take`}
                      className={`block w-full text-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white ${
                        inProgress ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#2563eb] hover:bg-blue-700'
                      }`}
                    >
                      {inProgress ? 'Resume Assessment' : 'Start Assessment'}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
