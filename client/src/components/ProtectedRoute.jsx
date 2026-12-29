
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useDelayedLoading from '../hooks/useDelayedLoading';
import { SkeletonDashboard } from './ui/skeleton';

// Role permission hierarchy
export const ROLE_HIERARCHY = {
  student: ['student'],
  lecturer: ['student', 'lecturer'],
  technician: ['student', 'technician'],
  manager: ['student', 'lecturer', 'technician', 'manager'],
};

export function getLoginPath(pathname) {
  if (['/staff', '/admin', '/rooms', '/maintenance'].some((prefix) => pathname.startsWith(prefix))) {
    return '/login/staff';
  }
  return '/login';
}

export function getUnauthorizedDestination(role) {
  if (role === 'student') return '/student';
  if (role === 'lecturer') return '/lecturer';
  return '/staff';
}

export function isAuthorizedRole(userRole, allowedRoles) {
  const effectiveRoles = ROLE_HIERARCHY[userRole] || [userRole];
  return allowedRoles.some((role) => effectiveRoles.includes(role));
}

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const showSkeleton = useDelayedLoading(loading);

  if (loading) {
    return (
      showSkeleton ? <div style={{ minHeight: '100vh', padding: 24 }}><SkeletonDashboard /></div> : <div className="fms-loading-reserved-space" aria-busy="true" />
    );
  }

  // Not authenticated: redirect to appropriate login page based on target URL
  if (!user) {
    const isExplicitLogout = Boolean(sessionStorage.getItem('fsktm_logged_out') || location.state?.loggedOut);
    const redirectLogin = getLoginPath(location.pathname);

    if (isExplicitLogout) {
      return <Navigate to={redirectLogin} state={{ loggedOut: true }} replace />;
    }

    return <Navigate to={redirectLogin} state={{ from: location }} replace />;
  }

  // Role verification with inheritance
  if (allowedRoles.length > 0) {
    if (!isAuthorizedRole(user.role, allowedRoles)) {
      return <Navigate to={getUnauthorizedDestination(user.role)} replace />;
    }
  }

  return children;
}
