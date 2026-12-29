
import { useAuth } from '../context/AuthContext';
import UserLayout from '../layouts/UserLayout';
import StaffLayout from '../layouts/StaffLayout';

export function shouldUseStaffLayout(user, isStaff) {
  return Boolean(isStaff || user?.role === 'technician' || user?.role === 'manager');
}

export default function Layout() {
  const { user, isStaff } = useAuth();

  // Route layout based on role
  if (shouldUseStaffLayout(user, isStaff)) {
    return <StaffLayout />;
  }

  return <UserLayout />;
}
