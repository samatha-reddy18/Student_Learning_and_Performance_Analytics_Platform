import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, CheckCircle2, Lock, ClipboardList } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Assessment } from '../../types';
import { Badge, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';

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
        title="My Assessments"
        subtitle="Timers continue running even after page refresh. Duplicate submissions are automatically prevented."
      />

      {loading ? (
        <LoadingSpinner />
      ) : assessments.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="w-6 h-6" />}
          title="No published assessments"
          description="Published exams for your enrolled courses will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {assessments.map((a) => {
            const done = a.attempt_status === 'SUBMITTED' || a.attempt_status === 'AUTO_SUBMITTED';
            const inProgress = a.attempt_status === 'IN_PROGRESS';

            return (
              <div key={a.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-2.5 flex-wrap">
                    <Badge variant="indigo">{a.course_code}</Badge>
                    {done && (
                      <Badge variant={a.passed ? 'emerald' : 'rose'}>
                        {a.passed ? 'Passed' : 'Failed'} · {a.percentage}%
                      </Badge>
                    )}
                    {inProgress && <Badge variant="amber">Timer Running</Badge>}
                    {!a.results_released && (
                      <Badge variant="slate"><Lock className="w-3 h-3" /> Answers Hidden</Badge>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{a.title}</h3>
                  <p className="mt-1 text-sm text-slate-500">{a.description}</p>
                  <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600 tabular-nums">
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-slate-400" /> {a.duration_minutes} mins</span>
                    <span className="flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-slate-400" /> Pass {a.passing_marks_pct}%</span>
                    <span>{a.question_count} questions · {a.total_marks} marks</span>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  {done ? (
                    <Link
                      to={`/attempts/${a.attempt_id}/result`}
                      className="block w-full text-center rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      View Result {a.results_released ? '& Answer Key' : '(Summary Only)'}
                    </Link>
                  ) : (
                    <Link
                      to={`/student/assessments/${a.id}/take`}
                      className={`block w-full text-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white ${
                        inProgress ? 'bg-amber-600 hover:bg-amber-700' : 'bg-indigo-600 hover:bg-indigo-700'
                      }`}
                    >
                      {inProgress ? 'Resume Attempt' : 'Start Assessment'}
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
