import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ArrowRight, UserCheck, ListTree, FileText } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course } from '../../types';
import { Badge, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';

export const MyCoursesPage: React.FC = () => {
  const { showToast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/courses')
      .then((res) => setCourses(res.data.courses))
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div>
      <PageHeader
        title="My Courses"
        subtitle="Only courses you are enrolled in are displayed. Track topic completion and open materials anytime."
      />

      {loading ? (
        <LoadingSpinner />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title="No enrolled courses"
          description="Contact your administrator to enroll in courses."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {courses.map((c) => {
            const totalTopics = c.topic_count || 0;
            const completedTopics = c.completed_topics || 0;
            const pct = c.progress_pct || 0;

            return (
              <div
                key={c.id}
                className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] flex flex-col justify-between hover:border-blue-200 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <Badge variant={c.code === 'JAVA101' ? 'amber' : c.code === 'WEB101' ? 'sky' : 'indigo'}>
                      {c.code}
                    </Badge>
                    <Badge variant="slate">{c.category}</Badge>
                  </div>

                  <h2 className="text-lg font-extrabold text-slate-900">{c.title}</h2>
                  <p className="mt-1.5 text-xs text-slate-500 line-clamp-2">{c.description}</p>

                  <p className="mt-3 text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#2563eb]" />
                    Instructor: {c.instructor_name || 'Faculty'}
                  </p>

                  {/* Topic Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-600 flex items-center gap-1">
                        <ListTree className="w-3.5 h-3.5 text-emerald-500" />
                        {completedTopics} / {totalTopics} Topics Completed
                      </span>
                      <span className="text-[#2563eb] tabular-nums">{pct}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-300"
                        style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Link
                    to={`/student/materials?course_id=${c.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#2563eb]"
                  >
                    <FileText className="w-3.5 h-3.5" /> {c.material_count} Materials
                  </Link>
                  <Link
                    to={`/student/courses/${c.id}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#edf5ff] px-4 py-2 text-xs font-bold text-[#2563eb] hover:bg-blue-100"
                  >
                    Open Course <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
