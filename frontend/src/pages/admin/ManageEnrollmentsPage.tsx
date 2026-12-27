import React, { useCallback, useEffect, useState } from 'react';
import {
  UserPlus,
  Trash2,
  Search,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Course, User } from '../../types';
import { Badge, LoadingSpinner, Modal, PageHeader } from '../../components/ui';

export const ManageEnrollmentsPage: React.FC = () => {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<any[]>([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [statusTab, setStatusTab] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');

  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [courseFilter, setCourseFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  // Reject Modal state
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const reqParams: any = {};
      if (statusTab !== 'ALL') reqParams.status = statusTab;
      const [rRes, cRes, sRes] = await Promise.all([
        api.get('/admin/enrollment-requests', { params: reqParams }),
        api.get('/courses'),
        api.get('/admin/users', { params: { role: 'STUDENT' } }),
      ]);
      setRequests(rRes.data.requests || []);
      setCounts(rRes.data.counts || { pending: 0, approved: 0, rejected: 0 });
      setCourses(cRes.data.courses || []);
      setStudents(sRes.data.users || []);
      if (!selectedCourse && cRes.data.courses[0]) setSelectedCourse(String(cRes.data.courses[0].id));
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [statusTab, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApprove = async (reqRow: any) => {
    try {
      await api.post(`/admin/enrollment-requests/${reqRow.id}/approve`);
      showToast(`Approved ${reqRow.student_name} for ${reqRow.course_code}. Student & instructor notified!`, 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await api.post(`/admin/enrollment-requests/${rejectTarget.id}/reject`, {
        rejection_reason: rejectReason.trim(),
      });
      showToast(`Rejected ${rejectTarget.student_name}'s request. Student notified.`, 'success');
      setRejectTarget(null);
      setRejectReason('');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleBulkEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || selectedStudentIds.length === 0) {
      showToast('Select a course and at least one student.', 'error');
      return;
    }
    try {
      const res = await api.post('/admin/enrollments/bulk', {
        course_id: Number(selectedCourse),
        student_ids: selectedStudentIds,
      });
      showToast(`Directly enrolled ${res.data.enrolledCount} student(s) (APPROVED).`, 'success');
      setSelectedStudentIds([]);
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Remove this enrollment record?')) return;
    try {
      await api.delete(`/admin/enrollments/${id}`);
      showToast('Enrollment removed.', 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const filtered = requests.filter((r) => {
    if (courseFilter && String(r.course_id) !== courseFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        String(r.student_name || '').toLowerCase().includes(q) ||
        String(r.roll_number || '').toLowerCase().includes(q) ||
        String(r.department || '').toLowerCase().includes(q) ||
        String(r.course_title || '').toLowerCase().includes(q) ||
        String(r.course_code || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div>
      <PageHeader
        title="Enrollment Requests & Management"
        subtitle="Approve or reject student course enrollment requests with reasons. Approvals notify both student and assigned instructor."
      />

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2 mb-5">
        <button
          onClick={() => setStatusTab('PENDING')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
            statusTab === 'PENDING' ? 'bg-amber-500 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-amber-50'
          }`}
        >
          <Clock className="w-3.5 h-3.5" /> Pending ({counts.pending})
        </button>
        <button
          onClick={() => setStatusTab('APPROVED')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
            statusTab === 'APPROVED' ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" /> Approved ({counts.approved})
        </button>
        <button
          onClick={() => setStatusTab('REJECTED')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
            statusTab === 'REJECTED' ? 'bg-rose-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-rose-50'
          }`}
        >
          <XCircle className="w-3.5 h-3.5" /> Rejected ({counts.rejected})
        </button>
        <button
          onClick={() => setStatusTab('ALL')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
            statusTab === 'ALL' ? 'bg-[#2563eb] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          All ({counts.pending + counts.approved + counts.rejected})
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, ID, department, or course..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-400"
          />
        </div>
        <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm">
          <option value="">All Courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
        </select>
      </div>

      {/* Requests Table */}
      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden mb-6">
          {filtered.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-400">
              No {statusTab !== 'ALL' ? statusTab.toLowerCase() : ''} enrollment requests found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#f8fbff] text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Student</th>
                    <th className="px-5 py-3 font-semibold">Department</th>
                    <th className="px-5 py-3 font-semibold">Course</th>
                    <th className="px-5 py-3 font-semibold">Request Date</th>
                    <th className="px-5 py-3 font-semibold text-center">Status</th>
                    <th className="px-5 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{r.student_name}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{r.roll_number || r.student_email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant="sky">{r.department || 'Other'}</Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant="indigo">{r.course_code}</Badge>
                        <span className="ml-2 text-slate-700 text-xs">{r.course_title}</span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {new Date(r.requested_at).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <Badge variant={r.status === 'APPROVED' ? 'emerald' : r.status === 'REJECTED' ? 'rose' : 'amber'}>
                          {r.status}
                        </Badge>
                        {r.status === 'REJECTED' && r.rejection_reason && (
                          <p className="text-[10px] text-rose-600 mt-1 max-w-[180px] mx-auto truncate" title={r.rejection_reason}>
                            {r.rejection_reason}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {r.status !== 'APPROVED' && (
                            <button
                              onClick={() => handleApprove(r)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                            </button>
                          )}
                          {r.status !== 'REJECTED' && (
                            <button
                              onClick={() => {
                                setRejectTarget(r);
                                setRejectReason(r.rejection_reason || '');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(r.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Direct Bulk Multi-Student Enrollment Card */}
      <form
        onSubmit={handleBulkEnroll}
        className="bg-white rounded-3xl border border-slate-100 p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#2563eb]" /> Direct Multi-Student Enrollment
            </h2>
            <p className="text-xs text-slate-500">Enroll students directly with Approved status.</p>
          </div>
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="rounded-xl border border-slate-300 bg-[#f8fbff] px-3.5 py-2 text-sm font-bold"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-2 rounded-2xl bg-slate-50 border border-slate-200/70">
          {students.map((s) => {
            const active = selectedStudentIds.includes(s.id);
            return (
              <button
                type="button"
                key={s.id}
                onClick={() =>
                  setSelectedStudentIds((prev) =>
                    prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                  )
                }
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#2563eb] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-blue-50'
                }`}
              >
                {s.full_name} {s.roll_number ? `(${s.roll_number})` : ''}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500">{selectedStudentIds.length} student(s) selected</span>
          <button
            type="submit"
            disabled={selectedStudentIds.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" /> Enroll Selected
          </button>
        </div>
      </form>

      {/* Reject Reason Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Enrollment Request"
        subtitle={rejectTarget ? `${rejectTarget.student_name} — ${rejectTarget.course_code}` : ''}
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Rejection Reason (shown to student &amp; sent via notification)
            </label>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Course prerequisite not met or section is full."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-rose-400"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setRejectTarget(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700">
              Confirm Rejection
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
