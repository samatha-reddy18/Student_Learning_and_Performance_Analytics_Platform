import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  Users,
  BookOpen,
  UserPlus,
  FileText,
  Sparkles,
  ListTree,
  ClipboardCheck,
  TrendingUp,
  BarChart3,
  Lightbulb,
  LogOut,
  Menu,
  X,
  GraduationCap,
  Search,
  Bell,
  Award,
  UserCircle,
  Link2,
  Eye,
  Settings,
  CheckCheck,
  Activity,
  FolderTree,
  MessageCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { NotificationItem } from '../types';
import { Badge } from './ui';
import { useSocket } from '../context/SocketContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { chatUnread, setChatUnread } = useSocket();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(Number(res.data.unreadCount || 0));
    } catch {
      // ignore transient errors
    }
  }, [user]);

  // Fetch initial chat unread count
  useEffect(() => {
    if (!user) return;
    api.get('/chat/unread').then((r) => setChatUnread(r.data.unread || 0)).catch(() => {});
  }, [user, setChatUnread]);

  useEffect(() => {
    if (!user) return;
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 20000);
    return () => clearInterval(timer);
  }, [user, fetchNotifications]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markReadAndGo = async (n: NotificationItem) => {
    if (!n.is_read) {
      try {
        await api.post(`/notifications/${n.id}/read`);
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {}
    }
    setNotifOpen(false);
    if (n.link) navigate(n.link);
  };

  const markAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications((prev) => prev.map((x) => ({ ...x, is_read: true })));
      setUnreadCount(0);
    } catch {}
  };

  if (!user) return null;

  const isInstructor = user.role === 'INSTRUCTOR';

  const navItems: NavItem[] =
    user.role === 'ADMIN'
      ? [
          { to: '/dashboard', label: 'Dashboard', icon: <LayoutGrid className="w-[18px] h-[18px]" /> },
          { to: '/admin/students', label: 'Student Management', icon: <Users className="w-[18px] h-[18px]" /> },
          { to: '/admin/instructors', label: 'Instructor Management', icon: <GraduationCap className="w-[18px] h-[18px]" /> },
          { to: '/admin/courses', label: 'Course Management', icon: <BookOpen className="w-[18px] h-[18px]" /> },
          { to: '/admin/assignments', label: 'Course Assignment', icon: <Link2 className="w-[18px] h-[18px]" /> },
          { to: '/admin/enrollments', label: 'Enrollment Requests', icon: <UserPlus className="w-[18px] h-[18px]" /> },
          { to: '/admin/activities', label: 'Instructor Activities', icon: <Activity className="w-[18px] h-[18px]" /> },
          { to: '/admin/materials', label: 'Topics & Materials', icon: <FolderTree className="w-[18px] h-[18px]" /> },
          { to: '/admin/assessments', label: 'Assessment Monitoring', icon: <Eye className="w-[18px] h-[18px]" /> },
          { to: '/admin/analytics', label: 'Performance Analytics', icon: <TrendingUp className="w-[18px] h-[18px]" /> },
          { to: '/admin/reports', label: 'Reports', icon: <BarChart3 className="w-[18px] h-[18px]" /> },
          { to: '/chat', label: 'Messages', icon: <span className="relative inline-flex"><MessageCircle className="w-[18px] h-[18px]" />{chatUnread > 0 && <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-rose-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center leading-none">{chatUnread > 9 ? '9+' : chatUnread}</span>}</span> },
          { to: '/admin/profile', label: 'Profile and Settings', icon: <Settings className="w-[18px] h-[18px]" /> },
        ]
      : isInstructor
      ? [
          { to: '/dashboard', label: 'Dashboard Overview', icon: <LayoutGrid className="w-[18px] h-[18px]" /> },
          { to: '/instructor/courses', label: 'My Courses', icon: <BookOpen className="w-[18px] h-[18px]" /> },
          { to: '/instructor/topics', label: 'Topic Management', icon: <ListTree className="w-[18px] h-[18px]" /> },
          { to: '/instructor/materials', label: 'Learning Materials', icon: <FileText className="w-[18px] h-[18px]" /> },
          { to: '/instructor/ai-studio', label: 'AI Question Generator', icon: <Sparkles className="w-[18px] h-[18px]" /> },
          { to: '/instructor/assessments', label: 'Assessment Management', icon: <ClipboardCheck className="w-[18px] h-[18px]" /> },
          { to: '/instructor/performance', label: 'Student Performance', icon: <TrendingUp className="w-[18px] h-[18px]" /> },
          { to: '/reports', label: 'Reports & Analytics', icon: <BarChart3 className="w-[18px] h-[18px]" /> },
          { to: '/chat', label: 'Messages', icon: <span className="relative inline-flex"><MessageCircle className="w-[18px] h-[18px]" />{chatUnread > 0 && <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-rose-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center leading-none">{chatUnread > 9 ? '9+' : chatUnread}</span>}</span> },
          { to: '/instructor/profile', label: 'My Profile', icon: <UserCircle className="w-[18px] h-[18px]" /> },
        ]
      : [
          { to: '/dashboard', label: 'Dashboard', icon: <LayoutGrid className="w-[18px] h-[18px]" /> },
          { to: '/student/courses', label: 'My Courses', icon: <BookOpen className="w-[18px] h-[18px]" /> },
          { to: '/student/materials', label: 'Learning Materials', icon: <FileText className="w-[18px] h-[18px]" /> },
          { to: '/student/assessments', label: 'Assessments', icon: <ClipboardCheck className="w-[18px] h-[18px]" /> },
          { to: '/student/results', label: 'My Results', icon: <Award className="w-[18px] h-[18px]" /> },
          { to: '/student/progress', label: 'Academic Progress', icon: <TrendingUp className="w-[18px] h-[18px]" /> },
          { to: '/student/recommendations', label: 'Learning Recommendations', icon: <Lightbulb className="w-[18px] h-[18px]" /> },
          { to: '/chat', label: 'Messages', icon: <span className="relative inline-flex"><MessageCircle className="w-[18px] h-[18px]" />{chatUnread > 0 && <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-rose-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center leading-none">{chatUnread > 9 ? '9+' : chatUnread}</span>}</span> },
          { to: '/student/profile', label: 'Profile', icon: <UserCircle className="w-[18px] h-[18px]" /> },
        ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    if (isInstructor || user.role === 'ADMIN') {
      navigate(`/instructor/performance?search=${encodeURIComponent(q)}`);
    } else {
      navigate(`/student/courses`);
    }
  };

  const roleSubtitle =
    user.role === 'ADMIN' ? 'Administrator' : user.role === 'INSTRUCTOR' ? user.department || 'Course Instructor' : user.roll_number || 'Student';

  const roleBadgeVariant =
    user.role === 'ADMIN' ? 'violet' : user.role === 'INSTRUCTOR' ? 'sky' : 'emerald';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white">
      {/* Brand Header inspired by LearningMate reference */}
      <div className="flex items-center justify-between px-6 py-5">
        <Link to="/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 via-sky-500 to-blue-600 flex items-center justify-center text-white shadow-sm">
            <GraduationCap className="w-4.5 h-4.5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight">
            <span className="text-emerald-500">Edu</span>
            <span className="text-sky-600">Pulse</span>
          </span>
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 rounded-lg text-slate-400 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2.5 rounded-xl text-[13.5px] font-medium transition-all ${
                isActive
                  ? 'bg-[#edf5ff] text-[#2563eb] font-semibold shadow-[inset_3px_0_0_0_#2563eb]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`
            }
          >
            <span className="shrink-0">{item.icon}</span>
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Bottom Featured Card strictly for Instructors */}
      <div className="p-4 space-y-3">
        {isInstructor && (
          <div className="rounded-2xl bg-[#f4f8ff] border border-sky-100 p-4 text-center">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-200 -mt-1 mb-2.5">
              <Sparkles className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-900">AI Question Studio</p>
            <p className="text-[11px] text-slate-500 mt-1 leading-snug">
              Generate topic-based MCQs and review them before publishing.
            </p>
            <Link
              to="/instructor/ai-studio"
              onClick={() => setSidebarOpen(false)}
              className="mt-3 inline-flex items-center justify-center w-full rounded-xl bg-[#2563eb] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors shadow-xs"
            >
              Generate MCQs
            </Link>
          </div>
        )}

        <Link
          to={user?.role === 'ADMIN' ? '/admin/profile' : user?.role === 'INSTRUCTOR' ? '/instructor/profile' : '/student/profile'}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 transition-colors"
        >
          <UserCircle className="w-4 h-4" />
          Profile Settings
        </Link>

        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f2f6fb] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[252px] lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/70 z-30 no-print">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-[260px] bg-white shadow-xl">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-[252px] flex flex-col min-w-0">
        {/* Top Utility Header matching reference image */}
        <header className="sticky top-0 z-20 bg-[#f2f6fb]/90 backdrop-blur-md border-b border-slate-200/50 px-4 sm:px-6 lg:px-8 py-3 no-print">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <Menu className="w-5 h-5" />
              </button>

              <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-xl">
                <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search for Students, Courses, Topics, Assessments..."
                  className="w-full rounded-2xl bg-white border border-slate-200/80 pl-11 pr-4 py-2.5 text-sm text-slate-700 placeholder:text-slate-400 shadow-2xs outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15"
                />
              </form>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => {
                    const next = !notifOpen;
                    setNotifOpen(next);
                    if (next) fetchNotifications();
                  }}
                  title="Notifications"
                  className="relative p-2.5 rounded-xl bg-white border border-slate-200/80 text-slate-600 hover:text-[#2563eb] hover:border-blue-200 transition-colors"
                >
                  <Bell className="w-4.5 h-4.5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">
                        Notifications {unreadCount > 0 && <span className="text-xs font-semibold text-rose-500">({unreadCount} unread)</span>}
                      </span>
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllRead}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563eb] hover:underline"
                        >
                          <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-8 text-center text-xs text-slate-400">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            onClick={() => markReadAndGo(n)}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                              !n.is_read ? 'bg-[#edf5ff]/70' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className={`text-xs font-bold ${!n.is_read ? 'text-slate-900' : 'text-slate-700'}`}>
                                {n.title}
                              </p>
                              {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#2563eb] shrink-0 mt-1" />}
                            </div>
                            <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{n.message}</p>
                            <p className="text-[10px] text-slate-400 mt-1">
                              {new Date(n.created_at).toLocaleString()}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="hidden sm:block h-7 w-px bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="hidden sm:block text-right leading-tight">
                  <p className="text-sm font-bold text-slate-900">{user.full_name}</p>
                  <p className="text-[11px] text-slate-500">{roleSubtitle}</p>
                </div>
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.full_name}
                    className="w-9 h-9 rounded-full object-cover border border-slate-200 shadow-sm"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-sm">
                    {getInitials(user.full_name)}
                  </div>
                )}
                <div className="hidden md:block lg:hidden">
                  <Badge variant={roleBadgeVariant}>{user.role}</Badge>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
