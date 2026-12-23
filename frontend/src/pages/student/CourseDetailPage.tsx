import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Download, ExternalLink, Clock, FileText, Lock } from 'lucide-react';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSpinner, Modal, PageHeader } from '../../components/ui';
import { LearningMaterial } from '../../types';

export const CourseDetailPage: React.FC = () => {
  const { id } = useParams();
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reading, setReading] = useState<LearningMaterial | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/courses/${id}`)
      .then((res) => setData(res.data))
      .catch((err) => {
        const msg = getApiError(err);
        setError(msg);
        showToast(msg, 'error');
      })
      .finally(() => setLoading(false));
  }, [id, showToast]);

  if (loading) return <LoadingSpinner />;
  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-10 text-center max-w-lg mx-auto mt-10">
        <Lock className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
        <p className="text-sm text-slate-600 mt-1">{error}</p>
        <Link to="/student/courses" className="inline-block mt-5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
          Back to My Courses
        </Link>
      </div>
    );
  }
  if (!data) return null;

  const { course, materials, assessments } = data;

  return (
    <div>
      <Link to="/student/courses" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600 mb-3">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to My Courses
      </Link>

      <PageHeader
        title={`${course.code}: ${course.title}`}
        subtitle={`Instructor: ${course.instructor_name || 'Faculty'} · ${course.description}`}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Learning Materials ({materials.length})</h2>
          {materials.map((m: LearningMaterial) => (
            <div key={m.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <Badge variant="sky">{m.topic}</Badge>
                <Badge variant="slate">{m.material_type}</Badge>
              </div>
              <h3 className="text-base font-bold text-slate-900">{m.title}</h3>
              <p className="text-xs text-slate-500 mt-1">{m.description}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {m.content_text && (
                  <button
                    onClick={() => setReading(m)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <FileText className="w-3.5 h-3.5" /> Read Notes
                  </button>
                )}
                <a
                  href={getDownloadUrl(`/materials/${m.id}/download`)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </a>
                {m.external_url && (
                  <a
                    href={m.external_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> External Resource
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <h2 className="text-base font-bold text-slate-900">Assessments ({assessments.length})</h2>
          {assessments.map((a: any) => (
            <div key={a.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-2">
                <Badge variant={a.attempt_status === 'SUBMITTED' || a.attempt_status === 'AUTO_SUBMITTED' ? 'emerald' : a.attempt_status === 'IN_PROGRESS' ? 'amber' : 'indigo'}>
                  {a.attempt_status ? a.attempt_status.replace('_', ' ') : 'Not Attempted'}
                </Badge>
                <span className="text-xs text-slate-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {a.duration_minutes}m
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900">{a.title}</h3>
              <p className="text-xs text-slate-500 mt-1">
                {a.question_count} questions · {a.total_marks} marks · Pass {a.passing_marks_pct}%
              </p>
              <div className="mt-4">
                {a.attempt_status === 'SUBMITTED' || a.attempt_status === 'AUTO_SUBMITTED' ? (
                  <Link
                    to={`/attempts/${a.attempt_id}/result`}
                    className="block w-full text-center rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    View Result ({a.attempt_percentage}%)
                  </Link>
                ) : (
                  <Link
                    to={`/student/assessments/${a.id}/take`}
                    className="block w-full text-center rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    {a.attempt_status === 'IN_PROGRESS' ? 'Resume Assessment' : 'Start Assessment'}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal open={Boolean(reading)} onClose={() => setReading(null)} title={reading?.title || 'Notes'} subtitle={reading?.topic}>
        <div className="whitespace-pre-wrap text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-xl p-4 border border-slate-200/80">
          {reading?.content_text}
        </div>
      </Modal>
    </div>
  );
};
