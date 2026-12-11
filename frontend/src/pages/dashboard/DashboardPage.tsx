import { useAuthStore } from '../../store/auth.store';
import StudentDashboard from './StudentDashboard';
import TechnicianDashboard from './TechnicianDashboard';
import ServiceDeskDashboard from './ServiceDeskDashboard';
import SupervisorDashboard from './SupervisorDashboard';
import AdminDashboard from './AdminDashboard';

/**
 * Dispatcher — renders the dashboard appropriate for the user's primary role.
 * Priority order: admin > management > supervisor > service_desk > technician > student/staff
 */
export default function DashboardPage() {
  const roles = useAuthStore((s) => s.user?.roles ?? []);

  // Determine dashboard based on role hierarchy
  if (roles.includes('admin'))        return <AdminDashboard />;
  if (roles.includes('management'))   return <SupervisorDashboard />;
  if (roles.includes('supervisor'))   return <SupervisorDashboard />;
  if (roles.includes('service_desk')) return <ServiceDeskDashboard />;
  if (roles.includes('technician'))   return <TechnicianDashboard />;
  
  // Default: student dashboard (covers student, staff, and other user types)
  return <StudentDashboard />;
}
