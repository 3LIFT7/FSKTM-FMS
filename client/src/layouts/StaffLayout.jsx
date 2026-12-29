import { useState, useMemo, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Avatar, Dropdown, Button, Space, Typography, Drawer, ConfigProvider, Tooltip } from 'antd';
import {
  LayoutDashboard,
  Compass,
  Calendar,
  AlertTriangle,
  Laptop,
  LayoutGrid,
  FileText,
  Upload,
  Users,
  BarChart2,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Menu as MenuIcon,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { StaffThemeProvider, useStaffTheme } from '../context/StaffThemeContext';
import { theme as baseTheme, staffDarkTheme } from '../theme';
import StatusTag from '../components/StatusTag';
import NotificationBell from '../components/NotificationBell';
import './StaffLayout.css';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

export function getStaffMenuItems(isManager) {
  const iconProps = { size: 16, strokeWidth: 1.5 };
  const items = [
    { key: '/staff', icon: <LayoutDashboard {...iconProps} />, label: 'Staff Dashboard' },
    { key: '/map', icon: <Compass {...iconProps} />, label: 'Interactive Floor Map' },
    { key: '/calendar', icon: <Calendar {...iconProps} />, label: 'Booking Calendar' },
    { key: '/tickets', icon: <AlertTriangle {...iconProps} />, label: 'Breakdown Tickets' },
    { key: '/devices/manage', icon: <Laptop {...iconProps} />, label: 'Device Counter & Loans' },
    { key: '/rooms', icon: <LayoutGrid {...iconProps} />, label: 'Room Facilities Control' },
  ];

  if (isManager) {
    items.push(
      { type: 'divider' },
      { key: '/admin/lab-usage-logs', icon: <FileText {...iconProps} />, label: 'Lab & Room Usage Logs' },
      { key: '/admin/schedule-import', icon: <Upload {...iconProps} />, label: 'Timetable CSV Import' },
      { key: '/admin/users', icon: <Users {...iconProps} />, label: 'Users & Roles Admin' },
      { key: '/admin/reports', icon: <BarChart2 {...iconProps} />, label: 'Reports & Analytics' },
      { key: '/admin/settings', icon: <Settings {...iconProps} />, label: 'System Settings' },
    );
  }

  return items;
}

export default function StaffLayout() {
  return (
    <StaffThemeProvider>
      <StaffLayoutShell />
    </StaffThemeProvider>
  );
}

function StaffLayoutShell() {
  const { user, logout } = useAuth();
  const { isDarkMode, toggleDarkMode } = useStaffTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isCompact, setIsCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth < 1024);
  useEffect(() => {
    const compactViewport = window.matchMedia('(max-width: 1023px)');
    const updateViewport = () => {
      setIsCompact(compactViewport.matches);
    };
    updateViewport();
    compactViewport.addEventListener('change', updateViewport);
    return () => {
      compactViewport.removeEventListener('change', updateViewport);
    };
  }, []);
  const navigate = useNavigate();

  const handleLogout = () => {
    navigate('/login/staff', { replace: true, state: { loggedOut: true } });
    logout();
  };
  const location = useLocation();

  const isManager = user?.role === 'manager';

  const menuItems = useMemo(() => getStaffMenuItems(isManager), [isManager]);

  const selectedKeys = useMemo(() => {
    const current = location.pathname;
    const match = menuItems.find(item => item.key && (item.key === current || current.startsWith(item.key) && item.key !== '/staff'));
    return match ? [match.key] : ['/staff'];
  }, [location.pathname, menuItems]);

  const userMenuItems = [
    {
      key: 'profile-info',
      disabled: true,
      label: (
        <div style={{ padding: '4px 0' }}>
          <div style={{ fontWeight: 600, color: 'var(--staff-text, #111827)' }}>{user?.name}</div>
          <div style={{ fontSize: 12, color: 'var(--staff-text-secondary, #6b7280)' }}>
            {user?.matric_or_staff_id || user?.email}
          </div>
          <div style={{ marginTop: 4 }}>
            <StatusTag status={user?.role} />
          </div>
        </div>
      ),
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogOut size={16} strokeWidth={1.5} style={{ color: 'var(--staff-danger, #dc2626)' }} />,
      label: <span style={{ color: 'var(--staff-danger, #dc2626)' }}>Sign Out</span>,
      onClick: handleLogout,
    },
  ];

  return (
    <ConfigProvider theme={isDarkMode ? staffDarkTheme : baseTheme}>
    <Layout className={`staff-portal-layout${isDarkMode ? ' is-dark' : ''}`} style={{ minHeight: '100vh' }}>
      {/* Desktop & Tablet Sider (>= 768px) */}
      {!isCompact && (
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={(val) => setCollapsed(val)}
          trigger={null}
          width={250}
          collapsedWidth={80}
          style={{
            background: 'var(--staff-sider-bg)',
            position: 'fixed',
            left: 0,
            top: 0,
            bottom: 0,
            height: '100vh',
            zIndex: 101,
          }}
        >
          {/* Brand header */}
          <div
            style={{
              height: 64,
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              borderBottom: '1px solid var(--staff-border, #E2E8F0)',
              overflow: 'hidden',
            }}
          >
            <img
              src={isDarkMode ? '/logo-fsktm-dark.png' : '/logo-fsktm.png'}
              alt="UTHM Logo"
              style={{
                height: 32,
                objectFit: 'contain',
                background: isDarkMode ? 'transparent' : '#FFFFFF',
                borderRadius: 6,
                padding: isDarkMode ? 0 : 2,
              }}
            />
            {!collapsed && (
              <div style={{ color: 'var(--staff-text, #0F172A)', lineHeight: 1.25 }}>
                <div style={{ fontWeight: 600, fontSize: 15, letterSpacing: '-0.01em' }}>
                  FMS <span style={{ color: 'var(--staff-accent, #1E3A8A)' }}>Command</span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--staff-text-secondary, #475569)' }}>
                  {isManager ? 'Lab Manager' : 'Operations Desk'}
                </div>
              </div>
            )}
          </div>

          {/* Menu Items */}
          <div style={{ height: 'calc(100vh - 64px)', overflowY: 'auto' }}>
            <Menu
              theme={isDarkMode ? 'dark' : 'light'}
              mode="inline"
              selectedKeys={selectedKeys}
              items={menuItems}
              onClick={({ key }) => navigate(key)}
              style={{
                background: 'transparent',
                borderRight: 'none',
                paddingTop: 8,
              }}
            />
          </div>
        </Sider>
      )}

      {/* Mobile & Tablet Drawer Navigation (< 1024px) */}
      <Drawer
        placement="left"
        width="min(280px, 88vw)"
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        styles={{
          header: { background: 'var(--staff-sider-bg)', borderBottom: '1px solid var(--staff-border)' },
          body: {
            background: 'var(--staff-sider-bg)',
            padding: 0,
            paddingBottom: 'env(safe-area-inset-bottom)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          },
        }}
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src={isDarkMode ? '/logo-fsktm-dark.png' : '/logo-fsktm.png'}
              alt="FSKTM"
              style={{
                height: 32,
                objectFit: 'contain',
                background: isDarkMode ? 'transparent' : '#FFFFFF',
                borderRadius: 6,
                padding: isDarkMode ? 0 : 2,
              }}
            />
            <div style={{ color: 'var(--staff-text)', lineHeight: 1.25 }}>
              <div style={{ fontWeight: 600, fontSize: 15, letterSpacing: '-0.01em' }}>
                FMS <span style={{ color: 'var(--staff-accent)' }}>Command</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--staff-text-secondary)' }}>
                {isManager ? 'Lab Manager' : 'Operations Desk'}
              </div>
            </div>
          </div>
        }
      >
        <div style={{ overflowY: 'auto', flex: 1 }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--staff-border)', marginBottom: 8 }}>
            <div style={{ color: 'var(--staff-text)', fontWeight: 500, fontSize: 14 }}>{user?.name}</div>
            <div style={{ color: 'var(--staff-text-secondary)', fontSize: 12, marginBottom: 4 }}>{user?.matric_or_staff_id || user?.email}</div>
            <StatusTag status={user?.role} />
          </div>
          <Menu
            theme={isDarkMode ? 'dark' : 'light'}
            mode="inline"
            selectedKeys={selectedKeys}
            items={menuItems}
            onClick={({ key }) => {
              navigate(key);
              setMobileDrawerOpen(false);
            }}
            style={{ background: 'transparent', borderRight: 'none' }}
          />
        </div>
        <div style={{ padding: '16px', borderTop: '1px solid var(--staff-border)' }}>
          <Button
            danger
            block
            icon={<LogOut size={16} strokeWidth={1.5} />}
            onClick={() => {
              setMobileDrawerOpen(false);
              handleLogout();
            }}
          >
            Sign Out
          </Button>
        </div>
      </Drawer>

      <Layout
        style={{
          marginLeft: !isCompact ? (collapsed ? 80 : 250) : 0,
          transition: 'margin-left 180ms cubic-bezier(0.22, 1, 0.36, 1)',
          minHeight: '100vh',
          minWidth: 0,
        }}
      >
        <Header
          style={{
            padding: '0 16px',
            background: 'var(--staff-surface, #FFFFFF)',
            borderBottom: '1px solid var(--staff-border, #E2E8F0)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 100,
            height: 64,
          }}
        >
          <Space align="center" size="middle">
            <Button
              type="text"
              icon={
                isCompact ? (
                  <MenuIcon size={18} strokeWidth={1.5} />
                ) : collapsed ? (
                  <PanelLeftOpen size={18} strokeWidth={1.5} />
                ) : (
                  <PanelLeftClose size={18} strokeWidth={1.5} />
                )
              }
              onClick={() => {
                if (isCompact) {
                  setMobileDrawerOpen(true);
                } else {
                  setCollapsed(!collapsed);
                }
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--staff-text-secondary)',
              }}
              aria-label="Toggle navigation menu"
            />
            <Text strong style={{ fontSize: 14, fontWeight: 500, color: 'var(--staff-text, #0F172A)' }} className="hidden sm:inline">
              FSKTM Operational Console
            </Text>
          </Space>

          <Space size="small" align="center">
            <Tooltip title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}>
              <Button
                type="text"
                shape="circle"
                className="staff-theme-toggle-btn"
                onClick={toggleDarkMode}
                icon={
                  <span
                    className="staff-theme-icon"
                    style={{ transform: isDarkMode ? 'rotate(0deg)' : 'rotate(-18deg)' }}
                  >
                    {isDarkMode ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
                  </span>
                }
                style={{
                  color: isDarkMode ? '#FBBF24' : 'var(--staff-text-secondary)',
                }}
                aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-pressed={isDarkMode}
              />
            </Tooltip>

            <div className="staff-bell-wrap">
              <NotificationBell />
            </div>

            <Dropdown menu={{ items: userMenuItems }} trigger={['click']} placement="bottomRight">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: '4px 6px', borderRadius: 8 }}>
                <Avatar
                  style={{
                    backgroundColor: 'var(--staff-surface-elevated, #E2E8F0)',
                    color: 'var(--staff-text, #111827)',
                    border: '1px solid var(--staff-border-strong)',
                    verticalAlign: 'middle',
                    fontWeight: 500,
                  }}
                  size={32}
                >
                  {user?.name ? user.name.charAt(0).toUpperCase() : 'S'}
                </Avatar>
                <div className="hidden md:flex" style={{ flexDirection: 'column', textAlign: 'left', lineHeight: 1.2 }}>
                  <Text strong style={{ fontSize: 13, maxWidth: 140 }} ellipsis>
                    {user?.name}
                  </Text>
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    {isManager ? 'Lab Manager' : 'Technician'}
                  </Text>
                </div>
              </div>
            </Dropdown>
          </Space>
        </Header>

        <Content
          style={{
            padding: isCompact ? '16px 12px' : '24px',
            minHeight: 280,
            minWidth: 0,
            background: 'var(--staff-bg, #F8FAFC)',
            overflowX: 'hidden',
            overflowY: 'auto',
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
    </ConfigProvider>
  );
}
