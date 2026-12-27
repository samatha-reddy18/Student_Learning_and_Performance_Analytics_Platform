import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Lock, Globe } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course } from '../../types';
import { Badge, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';

export const AssessmentMonitoringPage: React.FC = () => {
  const { showToast } = useToast();
  const [assessments, setAssessments] = useState<any[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseFilter, setCourseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (courseFilter) params.course_id = courseFilter;
      if (statusFilter) params.status = statusFilter;
      const [aRes, cRes] = await Promise.all([
        api.get('/admin/assessments', { params }),
        api.get('/courses'),
      ]);
      setAssessments(aRes.data.assessments);
      setCourses(cRes.data.courses);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [courseFilter, statusFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const togglePublish = async (a: any) => {
    try {
      await api.post(`/admin/assessments/${a.id}/toggle-publish`, {
        is_published: !a.is_published,
      });
      showToast(
        a.is_published ? 'Assessment unpublished / deactivated.' : 'Assessment published.',
        'success'
      );
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Assessment Monitoring"
        subtitle="Monitor all instructor-created assessments, participation rates, and unpublish if necessary. (Creation is handled by instructors.)"
      />

      <div className="flex flex-wrap gap-3 mb-5">
        <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm">
          <option value="">All Courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm">
          <option value="">All Statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft / Unpublished</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : assessments.length === 0 ? (
        <EmptyState icon={<Eye className="w-6 h-6" />} title="No assessments found" description="Instructor assessments will appear here." />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Assessment &amp; Course</th>
                  <th className="px-5 py-3 font-semibold">Instructor</th>
                  <th className="px-5 py-3 font-semibold text-center">Participation</th>
                  <th className="px-5 py-3 font-semibold text-right">Avg Score</th>
                  <th className="px-5 py-3 font-semibold text-center">Status</th>
                  <th className="px-5 py-3 font-semibold text-right">Admin Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assessments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{a.title}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="indigo">{a.course_code}</Badge>
                        <span className="text-[11px] text-slate-400">{a.duration_minutes}m · {a.total_marks} marks</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700 font-medium">{a.instructor_name || '-'}</td>
                    <td className="px-5 py-3.5 text-center text-xs tabular-nums">
                      <span className="font-bold text-slate-900">{a.attempted_count}</span> / {a.enrolled_students} students
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Badge variant={a.avg_score >= 50 ? 'emerald' : a.attempted_count > 0 ? 'rose' : 'slate'}>
                        {a.avg_score}%
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <Badge variant={a.is_published ? 'emerald' : 'amber'}>
                        {a.is_published ? 'Published' : 'Unpublished'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => togglePublish(a)}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                          a.is_published
                            ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {a.is_published ? <><Lock className="w-3.5 h-3.5" /> Unpublish</> : <><Globe className="w-3.5 h-3.5" /> Publish</>}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
