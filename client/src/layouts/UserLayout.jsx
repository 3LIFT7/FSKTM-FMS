import React, { useState, useMemo, useEffect } from 'react';
import NotificationBell from '../components/NotificationBell';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { Layout, Menu, Avatar, Dropdown, Space, Typography } from 'antd';
import {
  DashboardOutlined,
  CompassOutlined,
  CalendarOutlined,
  BookOutlined,
  LaptopOutlined,
  AlertOutlined,
  LogoutOutlined,
} from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import StatusTag from '../components/StatusTag';
import './UserLayout.css';

const { Header, Content, Footer } = Layout;
const { Text } = Typography;

export const menus = {
  Student: ['dashboard', 'availability', 'book-room', 'devices'],
  Lecturer: ['dashboard', 'availability', 'book-room', 'devices'],
  Technician: ['dashboard', 'bookings', 'devices', 'reports'],
  Manager: ['dashboard', 'bookings', 'devices', 'reports', 'users', 'import', 'analytics'],
};

export default function UserLayout() {
  const { user, logout } = useAuth();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isPhone, setIsPhone] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const phoneViewport = window.matchMedia('(max-width: 767px)');
    const updateViewport = () => setIsPhone(phoneViewport.matches);
    updateViewport();
    phoneViewport.addEventListener('change', updateViewport);
    return () => phoneViewport.removeEventListener('change', updateViewport);
  }, []);

  const handleLogout = () => {
    setProfileMenuOpen(false);
    navigate('/login', { replace: true, state: { loggedOut: true } });
    logout();
  };

  const roleKey = useMemo(() => {
    if (!user?.role) return 'Student';
    return user.role.charAt(0).toUpperCase() + user.role.slice(1).toLowerCase();
  }, [user]);

  const dashboardPath = user?.role === 'lecturer' ? '/lecturer' : '/student';

  // Primary top navbar items (4 core destinations)
  const allMenuItems = useMemo(() => ({
    dashboard: {
      key: dashboardPath,
      icon: <DashboardOutlined />,
      label: 'Dashboard',
    },
    availability: {
      key: '/map',
      icon: <CompassOutlined />,
      label: 'Floor map',
    },
    'book-room': {
      key: '/calendar',
      icon: <CalendarOutlined />,
      label: 'Book room',
    },
    devices: {
      key: '/devices',
      icon: <LaptopOutlined />,
      label: 'Devices',
    },
  }), [dashboardPath]);

  const allowedKeys = menus[roleKey] || menus.Student;
  const menuItems = allowedKeys.map(k => allMenuItems[k]).filter(Boolean);

  // Active menu key for top navbar
  const selectedKeys = useMemo(() => {
    const current = location.pathname;
    const match = menuItems.find(item => {
      if (item.key === current) return true;
      if (current.startsWith(item.key) && item.key !== '/student' && item.key !== '/lecturer') return true;
      return false;
    });
    return match ? [match.key] : [];
  }, [location.pathname, menuItems]);

  // Active key inside the user profile dropdown
  const profileSelectedKeys = useMemo(() => {
    const current = location.pathname;
    if (current.startsWith('/my-activity')) return ['/my-activity'];
    if (current.startsWith('/reports') || current.startsWith('/tickets')) return ['/reports/new'];
    return [];
  }, [location.pathname]);

  const handleProfileNav = (path) => {
    setProfileMenuOpen(false);
    navigate(path);
  };

  const userMenuItems = [
    {
      key: 'profile-info',
      disabled: true,
      label: (
        <div className="user-profile-dropdown__info">
          <div className="user-profile-dropdown__name">{user?.name}</div>
          <div className="user-profile-dropdown__id">
            {user?.matric_or_staff_id || user?.email}
          </div>
          <div style={{ marginTop: 6 }}>
            <StatusTag status={user?.role} />
          </div>
        </div>
      ),
    },
    { type: 'divider' },
    {
      key: '/my-activity',
      icon: <BookOutlined />,
      label: 'My activity',
      onClick: () => handleProfileNav('/my-activity'),
    },
    {
      key: '/reports/new',
      icon: <AlertOutlined />,
      label: 'Report issue',
      onClick: () => handleProfileNav('/reports/new'),
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined style={{ color: '#dc2626' }} />,
      label: <span style={{ color: '#dc2626' }}>Sign Out</span>,
      onClick: handleLogout,
    },
  ];

  const isProfileActionActive = profileSelectedKeys.length > 0;

  return (
    <Layout className="user-portal-layout" style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      <Header
        className="user-layout-header"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#FFFFFF',
          padding: '0 24px',
          borderBottom: '1px solid rgba(17, 24, 39, 0.08)',
          height: 64,
        }}
      >
        {/* Left side brand logo */}
        <div className="user-layout-brand-wrap" style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <Link to={dashboardPath} className="user-layout-brand-link" style={{ display: 'flex', alignItems: 'center', gap: 10, lineHeight: 'normal' }}>
            <img
              src="/logo-fsktm.png"
              alt="UTHM Logo"
              className="user-layout-brand-logo"
              style={{ height: 32, objectFit: 'contain' }}
            />
            <div className="user-layout-brand-text" style={{ lineHeight: 1.2 }}>
              <div className="user-layout-brand-title" style={{ fontWeight: 600, fontSize: 16, color: '#111827', lineHeight: 1.1 }}>
                FMS <span style={{ color: '#1E3A8A' }}>Portal</span>
              </div>
              <div className="user-layout-brand-subtitle" style={{ fontSize: 11, color: '#6B7487', lineHeight: 1.2 }}>
                <span className="hidden sm:inline">Universiti Tun Hussein Onn Malaysia </span>(UTHM)
              </div>
            </div>
          </Link>
        </div>

        {/* Center Navigation Menu (Tablets & Desktops >= 1024px) */}
        <div style={{ flex: 1, minWidth: 0, maxWidth: 680, margin: '0 24px' }} className="tablet-desktop-nav">
          <Menu
            mode="horizontal"
            selectedKeys={selectedKeys}
            items={menuItems}
            onClick={({ key }) => navigate(key)}
            style={{ borderBottom: 'none', fontWeight: 500, justifyContent: 'center' }}
          />
        </div>

        {/* Right side notifications & profile dropdown */}
        <Space className="user-layout-header-actions" size="middle" align="center">
          <NotificationBell />

          <Dropdown
            open={profileMenuOpen}
            onOpenChange={setProfileMenuOpen}
            menu={{
              items: userMenuItems,
              selectedKeys: profileSelectedKeys,
              className: 'user-profile-dropdown',
            }}
            trigger={['click']}
            placement="bottomRight"
          >
            <button
              type="button"
              className={`user-profile-trigger${isProfileActionActive ? ' is-active' : ''}`}
              aria-label="Open account menu"
              aria-expanded={profileMenuOpen}
            >
              <Avatar
                style={{ backgroundColor: '#ECEFF4', color: '#1E3A8A', verticalAlign: 'middle', fontWeight: 500 }}
                size={32}
              >
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </Avatar>
              <div className="hidden lg:flex" style={{ flexDirection: 'column', textAlign: 'left', lineHeight: 1.2 }}>
                <Text style={{ fontSize: 13, fontWeight: 500, maxWidth: 140, color: '#111827' }} ellipsis>
                  {user?.name}
                </Text>
                <Text type="secondary" style={{ fontSize: 12, color: '#6B7487' }}>
                  {roleKey}
                </Text>
              </div>
            </button>
          </Dropdown>
        </Space>
      </Header>

      {/* Centered Main Content Area */}
      <Content className="user-layout-content" style={{ padding: '20px 14px', maxWidth: 1280, minWidth: 0, width: '100%', margin: '0 auto' }}>
        <Outlet />
      </Content>

      <Footer className="user-portal-footer" style={{ textAlign: 'center', color: '#94A3B8', fontSize: 12, background: 'transparent', padding: '16px' }}>
        FSKTM Integrated Facility Booking & Maintenance System © {new Date().getFullYear()} Universiti Tun Hussein Onn Malaysia (UTHM)
      </Footer>

      {isPhone && (
        <nav className="user-mobile-bottom-nav" aria-label="Academic mobile navigation">
          {[
            { key: dashboardPath, label: 'Home', icon: DashboardOutlined },
            { key: '/map', label: 'Map', icon: CompassOutlined },
            { key: '/calendar', label: 'Book', icon: CalendarOutlined },
            { key: '/devices', label: 'Devices', icon: LaptopOutlined },
          ].map((item) => {
            const Icon = item.icon;
            const isActive =
              item.key === '/student' || item.key === '/lecturer'
                ? location.pathname === item.key
                : location.pathname.startsWith(item.key);
            return (
              <button
                key={item.key}
                type="button"
                className={`user-mobile-bottom-nav__item${isActive ? ' is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => navigate(item.key)}
              >
                <Icon style={{ fontSize: 18 }} aria-hidden="true" />
                <span className="user-mobile-bottom-nav__label">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </Layout>
  );
}
