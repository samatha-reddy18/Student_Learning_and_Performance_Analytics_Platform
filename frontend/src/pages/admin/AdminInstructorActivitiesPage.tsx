import React, { useCallback, useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, User } from '../../types';
import { Badge, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';

export const AdminInstructorActivitiesPage: React.FC = () => {
  const { showToast } = useToast();
  const [instructors, setInstructors] = useState<User[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [instructorFilter, setInstructorFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/admin/users', { params: { role: 'INSTRUCTOR' } }),
      api.get('/courses'),
    ])
      .then(([iRes, cRes]) => {
        setInstructors(iRes.data.users || []);
        setCourses(cRes.data.courses || []);
      })
      .catch(() => {});
  }, []);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (instructorFilter) params.instructor_id = instructorFilter;
      if (courseFilter) params.course_id = courseFilter;
      const res = await api.get('/admin/instructor-activities', { params });
      setActivities(res.data.activities || []);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [instructorFilter, courseFilter, showToast]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  const badgeVariant = (type: string): 'emerald' | 'sky' | 'amber' | 'rose' | 'violet' => {
    if (type.includes('UPLOADED') || type.includes('CREATED')) return 'emerald';
    if (type.includes('PUBLISHED')) return 'sky';
    if (type.includes('UPDATED')) return 'amber';
    if (type.includes('DELETED') || type.includes('UNPUBLISHED')) return 'rose';
    return 'violet';
  };

  return (
    <div>
      <PageHeader
        title="Instructor Activities"
        subtitle="Monitor topics created, notes updated, and learning materials uploaded/shared by each instructor."
      />

      <div className="bg-white rounded-3xl border border-slate-100 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] mb-6 grid grid-cols-1 md:grid-cols-2 gap-3">
        <select
          value={instructorFilter}
          onChange={(e) => setInstructorFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium"
        >
          <option value="">All Instructors</option>
          {instructors.map((i) => (
            <option key={i.id} value={i.id}>{i.full_name} ({i.email})</option>
          ))}
        </select>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium"
        >
          <option value="">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : activities.length === 0 ? (
        <EmptyState
          icon={<Activity className="w-6 h-6" />}
          title="No instructor activities recorded yet"
          description="Activities appear automatically whenever an instructor creates/updates topics or uploads/shares learning materials."
        />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Instructor</th>
                  <th className="px-5 py-3 font-semibold">Course</th>
                  <th className="px-5 py-3 font-semibold">Topic / Concept</th>
                  <th className="px-5 py-3 font-semibold">Activity</th>
                  <th className="px-5 py-3 font-semibold">Description</th>
                  <th className="px-5 py-3 font-semibold">Date &amp; Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activities.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{a.instructor_name}</p>
                      <p className="text-[11px] text-slate-400">{a.instructor_email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      {a.course_code ? (
                        <Badge variant="indigo">{a.course_code}</Badge>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">
                      <p className="font-semibold">{a.topic_name || '-'}</p>
                      {a.concept_name && a.concept_name !== a.topic_name && (
                        <p className="text-slate-400">{a.concept_name}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={badgeVariant(a.activity_type)}>
                        {a.activity_type.replace(/_/g, ' ')}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 max-w-sm">{a.description}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(a.created_at).toLocaleString()}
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
