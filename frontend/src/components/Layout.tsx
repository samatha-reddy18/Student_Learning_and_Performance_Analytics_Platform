import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  UserPlus,
  FileText,
  Sparkles,
  HelpCircle,
  ClipboardList,
  BarChart3,
  Lightbulb,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Badge } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) return null;

  const navItems: NavItem[] =
    user.role === 'ADMIN'
      ? [
          { to: '/dashboard', label: 'Overview', icon: <LayoutDashboard className="w-4.5 h-4.5" /> },
          { to: '/admin/users', label: 'Manage Users', icon: <Users className="w-4.5 h-4.5" /> },
          { to: '/admin/courses', label: 'Manage Courses', icon: <BookOpen className="w-4.5 h-4.5" /> },
          { to: '/admin/enrollments', label: 'Enrollments', icon: <UserPlus className="w-4.5 h-4.5" /> },
          { to: '/instructor/materials', label: 'Materials', icon: <FileText className="w-4.5 h-4.5" /> },
          { to: '/instructor/ai-studio', label: 'AI Question Studio', icon: <Sparkles className="w-4.5 h-4.5" /> },
          { to: '/instructor/questions', label: 'Question Bank', icon: <HelpCircle className="w-4.5 h-4.5" /> },
          { to: '/instructor/assessments', label: 'Assessments', icon: <ClipboardList className="w-4.5 h-4.5" /> },
          { to: '/reports', label: 'Reports & CSV', icon: <BarChart3 className="w-4.5 h-4.5" /> },
        ]
      : user.role === 'INSTRUCTOR'
      ? [
          { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4.5 h-4.5" /> },
          { to: '/instructor/materials', label: 'Learning Materials', icon: <FileText className="w-4.5 h-4.5" /> },
          { to: '/instructor/ai-studio', label: 'AI Question Studio', icon: <Sparkles className="w-4.5 h-4.5" /> },
          { to: '/instructor/questions', label: 'Question Bank', icon: <HelpCircle className="w-4.5 h-4.5" /> },
          { to: '/instructor/assessments', label: 'Assessments', icon: <ClipboardList className="w-4.5 h-4.5" /> },
          { to: '/reports', label: 'Reports & CSV', icon: <BarChart3 className="w-4.5 h-4.5" /> },
        ]
      : [
          { to: '/dashboard', label: 'My Dashboard', icon: <LayoutDashboard className="w-4.5 h-4.5" /> },
          { to: '/student/courses', label: 'My Courses', icon: <BookOpen className="w-4.5 h-4.5" /> },
          { to: '/student/assessments', label: 'Assessments', icon: <ClipboardList className="w-4.5 h-4.5" /> },
          { to: '/student/recommendations', label: 'Recommendations', icon: <Lightbulb className="w-4.5 h-4.5" /> },
        ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleBadgeVariant =
    user.role === 'ADMIN' ? 'violet' : user.role === 'INSTRUCTOR' ? 'indigo' : 'emerald';

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <p className="font-bold text-slate-900 leading-none text-sm">EduPulse</p>
            <p className="text-[11px] font-medium text-slate-500 mt-1">Analytics Platform</p>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 rounded-lg text-slate-400 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-100">
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 mb-3">
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className="text-sm font-semibold text-slate-900 truncate">{user.full_name}</p>
            <Badge variant={roleBadgeVariant}>{user.role}</Badge>
          </div>
          <p className="text-xs text-slate-500 truncate">{user.email}</p>
          {user.roll_number && (
            <p className="text-[11px] text-slate-400 mt-0.5 font-mono">{user.roll_number}</p>
          )}
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/80 z-30 no-print">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-64 bg-white shadow-xl">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-20 flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200 no-print">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <GraduationCap className="w-5 h-5 text-indigo-600" />
            EduPulse Analytics
          </div>
          <Badge variant={roleBadgeVariant}>{user.role}</Badge>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
