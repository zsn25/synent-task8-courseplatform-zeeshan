// Admin panel shell: side navigation + nested routes.
import { NavLink, Route, Routes } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { Alert } from '../../components/ui.jsx';
import Dashboard from './Dashboard.jsx';
import AdminCourses from './AdminCourses.jsx';
import CourseEditor from './CourseEditor.jsx';
import { AdminEnrollments, AdminUsers } from './AdminTables.jsx';

const link = ({ isActive }) =>
  `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-500 text-white' : 'text-slate-600 hover:bg-slate-100'}`;

export default function AdminApp() {
  const { user } = useAuth();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">Admin</h1>
        <nav className="flex gap-1 overflow-x-auto" aria-label="Admin">
          <NavLink end to="/admin" className={link}>Dashboard</NavLink>
          <NavLink to="/admin/courses" className={link}>Courses</NavLink>
          <NavLink to="/admin/users" className={link}>Users</NavLink>
          <NavLink to="/admin/enrollments" className={link}>Enrollments</NavLink>
        </nav>
      </div>
      {user?.isDemo && (
        <div className="mb-6">
          <Alert tone="warning"><strong>Demo mode — read-only.</strong> You can explore everything; saving changes is disabled for this account.</Alert>
        </div>
      )}
      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="courses" element={<AdminCourses />} />
        <Route path="courses/new" element={<CourseEditor />} />
        <Route path="courses/:id" element={<CourseEditor />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="enrollments" element={<AdminEnrollments />} />
      </Routes>
    </div>
  );
}
