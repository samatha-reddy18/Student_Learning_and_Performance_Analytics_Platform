import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ArrowRight, FileText, ClipboardList } from 'lucide-react';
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
        title="My Enrolled Courses"
        subtitle="You can access learning materials and assessments strictly for courses you are enrolled in."
      />

      {loading ? (
        <LoadingSpinner />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title="No enrolled courses"
          description="Contact your administrator to enroll in courses for this semester."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {courses.map((c) => (
            <Link
              key={c.id}
              to={`/student/courses/${c.id}`}
              className="group bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-indigo-300 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <Badge variant="indigo">{c.code}</Badge>
                  <Badge variant="slate">{c.category}</Badge>
                </div>
                <h2 className="text-lg font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                  {c.title}
                </h2>
                <p className="mt-1.5 text-sm text-slate-500 line-clamp-2">{c.description}</p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1"><FileText className="w-3.5 h-3.5" /> {c.material_count} materials</span>
                  <span className="flex items-center gap-1"><ClipboardList className="w-3.5 h-3.5" /> {c.assessment_count} exams</span>
                </div>
                <span className="font-semibold text-indigo-600 flex items-center gap-1">
                  Open <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
