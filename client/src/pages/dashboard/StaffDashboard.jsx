import Table from '../../components/PortalTable';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  Row,
  Col,
  Card,
  Button,
  Empty,
  Space,
  Typography,
  Modal,
  Drawer,
  Input,
  message,
  } from 'antd';
import {
  Wrench,
  Calendar,
  AlertTriangle,
  Laptop,
  Check,
  X,
  RefreshCw,
  Compass,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import StatusTag from '../../components/StatusTag';
import { formatDateTime } from '../../utils/date';
import useDelayedLoading from '../../hooks/useDelayedLoading';
import { skeletonTableLoading } from '../../components/ui/skeleton';
import { SkeletonDashboard } from '../../components/ui/skeleton';
import './StaffDashboard.css';

const { Title, Text } = Typography;

/**
 * Smoothly animates a numeric KPI count from 0 (or previous value) on mount & refresh.
 */
function AnimatedCount({ value, triggerKey }) {
  const [display, setDisplay] = useState(value);
  const prevValueRef = useRef(0);

  useEffect(() => {
    const target = Number(value) || 0;
    if (typeof window === 'undefined') {
      setDisplay(target);
      return;
    }
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reducedMotion) {
      setDisplay(target);
      prevValueRef.current = target;
      return;
    }

    const startVal = triggerKey > 0 ? 0 : prevValueRef.current;
    const duration = 420;
    let startTime = null;
    let rafId = null;

    const step = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        prevValueRef.current = target;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [value, triggerKey]);

  return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{display}</span>;
}

export default function StaffDashboard() {
  const { user, isManager } = useAuth();
  const navigate = useNavigate();
  const [maintenanceLocations, setMaintenanceLocations] = useState([]);
  const [openIssues, setOpenIssues] = useState([]);
  const [pendingLoans, setPendingLoans] = useState([]);
  const [pendingBookings, setPendingBookings] = useState([]);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [exitingBookingIds, setExitingBookingIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [refreshEpoch, setRefreshEpoch] = useState(0);
  const [isRefreshingAnim, setIsRefreshingAnim] = useState(false);
  const [highlightedSection, setHighlightedSection] = useState(null);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768
  );
  const fetchingRef = useRef(false);

  // Reject modal state
  const [rejectingBookingId, setRejectingBookingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  // Slide-over ticket detail drawer state
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [issueNotes, setIssueNotes] = useState('');
  const [issueUpdating, setIssueUpdating] = useState(false);

  // Room maintenance quick-action modal state
  const [selectedMaintenanceRoom, setSelectedMaintenanceRoom] = useState(null);
  const [roomUpdating, setRoomUpdating] = useState(false);

  useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const syncViewport = () => setIsMobile(mobileQuery.matches);
    syncViewport();
    mobileQuery.addEventListener('change', syncViewport);
    return () => mobileQuery.removeEventListener('change', syncViewport);
  }, []);

  useEffect(() => {
    fetchOperationalData();
    const timer = setInterval(() => fetchOperationalData({ silent: true }), 30000);
    return () => clearInterval(timer);
  }, []);

  async function fetchOperationalData({ isManualRefresh = false, silent = false } = {}) {
    // Prevent duplicate calls (React StrictMode double-invoke in dev)
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    if (!silent) setLoading(true);
    if (isManualRefresh) {
      setIsRefreshingAnim(false);
    }
    try {
      const [locRes, issueRes, loanRes, bookRes] = await Promise.all([
        fetch('/api/locations', { credentials: 'include' }),
        fetch('/api/issues', { credentials: 'include' }),
        fetch('/api/device-loans', { credentials: 'include' }),
        fetch('/api/bookings?status=pending', { credentials: 'include' }),
      ]);

      const locData = await locRes.json();
      const issueData = await issueRes.json();
      const loanData = await loanRes.json();
      const bookData = await bookRes.json();

      if (locData.success) {
        setMaintenanceLocations(locData.locations.filter(l => l.status === 'maintenance'));
      }
      if (issueData.success) {
        setOpenIssues(issueData.reports.filter(r => r.status === 'open' || r.status === 'in_progress'));
      }
      if (loanData.success) {
        setPendingLoans(loanData.loans.filter(l => ['pending', 'pending_technician'].includes(l.status) || l.is_overdue));
      }
      if (bookData.success) {
        setPendingBookings(bookData.bookings);
      }

      if (isManualRefresh) {
        setRefreshEpoch((n) => n + 1);
        setIsRefreshingAnim(true);
        window.setTimeout(() => setIsRefreshingAnim(false), 450);
      }
    } catch (err) {
      console.error(err);
      message.error('Failed to load operational data');
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  }

  function animateAndRemoveBooking(bookingId, groupId) {
    setExitingBookingIds((prev) => {
      const next = new Set(prev);
      next.add(bookingId);
      return next;
    });
    window.setTimeout(() => {
      setPendingBookings((prev) =>
        prev.filter((b) =>
          groupId ? b.recurrence_group_id !== groupId : b.booking_id !== bookingId
        )
      );
      setExitingBookingIds((prev) => {
        const next = new Set(prev);
        next.delete(bookingId);
        return next;
      });
      fetchOperationalData();
    }, 260);
  }

  async function handleApproveBooking(record) {
    const bookingId = record.booking_id;
    setActionLoadingId(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'approve' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to approve booking.');
      message.success(`Approved booking for ${record.location_name || 'facility'}`);
      animateAndRemoveBooking(bookingId, record.recurrence_group_id);
    } catch (err) {
      message.error(err.message);
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleRejectConfirm() {
    if (!rejectingBookingId) return;
    const target = groupedPendingBookings.find((b) => b.booking_id === rejectingBookingId);
    setActionLoadingId(rejectingBookingId);
    try {
      const res = await fetch(`/api/bookings/${rejectingBookingId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'reject',
          reason: rejectReason || 'Schedule conflict or administrative review.',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reject booking.');
      message.success(`Rejected booking for ${target?.location_name || 'facility'}`);
      const removedId = rejectingBookingId;
      setRejectingBookingId(null);
      setRejectReason('');
      animateAndRemoveBooking(removedId, target?.recurrence_group_id);
    } catch (err) {
      message.error(err.message);
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleUpdateIssueStatus(nextStatus) {
    if (!selectedIssue) return;
    setIssueUpdating(true);
    try {
      const res = await fetch(`/api/issues/${selectedIssue.report_id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          status: nextStatus,
          resolution_notes: issueNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update ticket status.');
      message.success(`Ticket #${selectedIssue.report_id} updated to ${nextStatus.replace('_', ' ')}`);
      setSelectedIssue(null);
      setIssueNotes('');
      fetchOperationalData();
    } catch (err) {
      message.error(err.message);
    } finally {
      setIssueUpdating(false);
    }
  }

  async function handleToggleRoomStatus(room, nextStatus) {
    if (!room) return;
    setRoomUpdating(true);
    try {
      const res = await fetch(`/api/locations/${room.location_id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update room status.');
      message.success(`${room.name} marked as ${nextStatus === 'available' ? 'Available' : 'Maintenance'}`);
      setSelectedMaintenanceRoom(null);
      fetchOperationalData();
    } catch (err) {
      message.error(err.message);
    } finally {
      setRoomUpdating(false);
    }
  }

  function handleKpiClick(key) {
    if (key === 'loans') {
      navigate('/devices/manage');
      return;
    }
    const sectionMap = {
      maintenance: 'section-maintenance',
      approvals: 'section-approvals',
      tickets: 'section-tickets',
    };
    const targetId = sectionMap[key];
    if (!targetId) return;
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setHighlightedSection(key);
    window.setTimeout(() => {
      setHighlightedSection((curr) => (curr === key ? null : curr));
    }, 1200);
  }

  function openIssueDrawer(issue) {
    setSelectedIssue(issue);
    setIssueNotes(issue?.resolution_notes || '');
  }

  // Group weekly recurring bookings by recurrence_group_id so the technician approves 1 request for the full semester
  const groupedPendingBookings = useMemo(() => {
    const groupMap = new Map();
    const list = [];

    pendingBookings.forEach(b => {
      const gId = b.recurrence_group_id;
      if (gId) {
        if (!groupMap.has(gId)) {
          const item = {
            ...b,
            allSessions: [b],
            is_recurring_series: true,
            total_weeks: 1,
            first_date: b.start_time,
            last_date: b.start_time,
          };
          groupMap.set(gId, item);
          list.push(item);
        } else {
          const item = groupMap.get(gId);
          item.allSessions.push(b);
          item.total_weeks += 1;
          if (new Date(b.start_time) < new Date(item.first_date)) item.first_date = b.start_time;
          if (new Date(b.start_time) > new Date(item.last_date)) item.last_date = b.start_time;
        }
      } else {
        list.push({ ...b, is_recurring_series: false });
      }
    });

    return list.sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || a.booking_id - b.booking_id);
  }, [pendingBookings]);

  const bookingColumns = [
    {
      title: 'Facility',
      dataIndex: 'location_name',
      key: 'location_name',
      width: '20%',
      render: (name, record) => (
        <div>
          <div style={{ fontWeight: 500, color: 'var(--staff-text)' }}>{name}</div>
          <div className="staff-mono-code">{record.location_code}</div>
        </div>
      ),
    },
    {
      title: 'Requester',
      dataIndex: 'user_name',
      key: 'user_name',
      width: '17%',
      render: (name, record) => (
        <div>
          <div style={{ fontWeight: 500, color: 'var(--staff-text)' }}>{name}</div>
          <div style={{ fontSize: 12, color: 'var(--staff-text-secondary)', textTransform: 'capitalize' }}>
            {record.user_role}
          </div>
        </div>
      ),
    },
    {
      title: 'Purpose / Course',
      key: 'purpose',
      width: '23%',
      render: (_, record) => (
        <div>
          {record.course_id && (
            <div className="staff-course-pill">{record.course_id}</div>
          )}
          <div style={{ fontSize: 13, color: 'var(--staff-text)' }}>{record.purpose}</div>
          {record.is_recurring_series && (
            <div className="staff-series-badge">
              <span className="staff-status-dot" style={{ background: 'var(--staff-accent)' }} />
              <span>Entire semester · {record.total_weeks} wks</span>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Time Window',
      key: 'time',
      width: '22%',
      sorter: (a, b) => new Date(a.start_time) - new Date(b.start_time),
      render: (_, record) => {
        if (record.is_recurring_series) {
          const dayName = dayjs(record.start_time).format('ddd');
          const timeRange = `${dayjs(record.start_time).format('HH:mm')}–${dayjs(record.end_time).format('HH:mm')}`;
          const dateSpan = `${dayjs(record.first_date).format('DD/MM/YYYY')} → ${dayjs(record.last_date).format('DD/MM/YYYY')}`;
          return (
            <div>
              <div style={{ fontWeight: 500, color: 'var(--staff-text)', fontVariantNumeric: 'tabular-nums' }}>
                Every {dayName} · {timeRange}
              </div>
              <div className="staff-mono-code">{dateSpan}</div>
            </div>
          );
        }
        return (
          <span className="staff-mono-code" style={{ fontSize: 12, color: 'var(--staff-text-secondary)' }}>
            {formatDateTime(record.start_time)} &rarr; {formatDateTime(record.end_time)}
          </span>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: '18%',
      align: 'right',
      render: (_, record) => (
        <Space size={8} wrap>
          <Button
            size="small"
            type="primary"
            className="staff-approve-btn"
            icon={<Check size={14} strokeWidth={1.75} />}
            loading={actionLoadingId === record.booking_id}
            onClick={() => handleApproveBooking(record)}
          >
            {record.is_recurring_series ? `Approve (${record.total_weeks}w)` : 'Approve'}
          </Button>
          <Button
            size="small"
            danger
            className="staff-reject-btn"
            icon={<X size={14} strokeWidth={1.75} />}
            onClick={() => {
              setRejectingBookingId(record.booking_id);
              setRejectReason('');
            }}
          >
            Reject
          </Button>
        </Space>
      ),
    },
  ];

  const issueColumns = [
    {
      title: 'Ticket',
      dataIndex: 'report_id',
      key: 'report_id',
      width: 84,
      render: (id) => <span className="staff-mono-code">#{id}</span>,
    },
    {
      title: 'Location / Item',
      key: 'target',
      width: '28%',
      render: (_, record) => (
        <span style={{ fontWeight: 500, color: 'var(--staff-text)' }}>
          {record.location_name || record.device_name || 'Faculty Facility'}
        </span>
      ),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (desc) => <span style={{ color: 'var(--staff-text-secondary)' }}>{desc}</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 124,
      align: 'right',
      render: (status) => <StatusTag status={status} />,
    },
  ];

  const kpiItems = [
    {
      key: 'maintenance',
      accent: 'amber',
      label: 'Maintenance Rooms',
      value: maintenanceLocations.length,
      icon: <Wrench size={16} strokeWidth={1.5} />,
      valueColor: maintenanceLocations.length > 0 ? 'var(--staff-warning)' : 'var(--staff-text)',
      cue: 'Inspect',
    },
    {
      key: 'approvals',
      accent: 'blue',
      label: 'Booking Approvals',
      value: groupedPendingBookings.length,
      icon: <Calendar size={16} strokeWidth={1.5} />,
      valueColor: groupedPendingBookings.length > 0 ? 'var(--staff-accent)' : 'var(--staff-text)',
      cue: 'Review',
    },
    {
      key: 'tickets',
      accent: 'rose',
      label: 'Breakdown Tickets',
      value: openIssues.length,
      icon: <AlertTriangle size={16} strokeWidth={1.5} />,
      valueColor: openIssues.length > 0 ? 'var(--staff-danger)' : 'var(--staff-text)',
      cue: 'Triage',
    },
    {
      key: 'loans',
      accent: 'slate',
      label: 'Pending Loans',
      value: pendingLoans.length,
      icon: <Laptop size={16} strokeWidth={1.5} />,
      valueColor: 'var(--staff-text)',
      cue: 'Manage',
    },
  ];

  if (loading && maintenanceLocations.length === 0 && openIssues.length === 0 && pendingLoans.length === 0 && pendingBookings.length === 0) {
    return showSkeleton ? <div style={{ padding: 24 }}><SkeletonDashboard /></div> : <div className="fms-loading-reserved-space" aria-busy="true" />;
  }

  return (
    <div className={`staff-dashboard${isRefreshingAnim ? ' is-refreshing' : ''}`}>
      {/* Operational Header */}
      <header className="staff-dashboard-header">
        <div>
          <Title level={2} className="staff-dashboard-title">
            Staff Operational Command
          </Title>
          <div className="staff-dashboard-meta">
            <span
              className="staff-status-dot staff-status-dot--live"
              style={{ background: 'var(--staff-positive)' }}
              aria-hidden="true"
            />
            <span>{isManager ? 'Lab Manager' : 'Operations Technician'}</span>
            <span aria-hidden="true">·</span>
            <span>Signed in as {user?.name || 'Staff'}</span>
          </div>
        </div>

        <Space wrap size={8}>
          <Link to="/map">
            <Button icon={<Compass size={16} strokeWidth={1.5} />} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              Interactive Map
            </Button>
          </Link>
          <Button
            icon={
              <span className={`staff-refresh-icon${loading ? ' is-spinning' : ''}`}>
                <RefreshCw size={16} strokeWidth={1.5} />
              </span>
            }
            onClick={() => fetchOperationalData({ isManualRefresh: true })}
            disabled={loading}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            Refresh
          </Button>
        </Space>
      </header>

      {/* KPI Statistic Cards */}
      <Row gutter={[12, 12]}>
        {kpiItems.map((item) => (
          <Col xs={12} sm={12} lg={6} key={item.key} className="staff-stagger-card">
            <Card
              className="staff-kpi-card"
              data-accent={item.accent}
              role="button"
              tabIndex={0}
              aria-label={`${item.label}: ${item.value}. Click to ${item.cue.toLowerCase()}`}
              onClick={() => handleKpiClick(item.key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleKpiClick(item.key);
                }
              }}
            >
              <div className="staff-kpi-label-row">
                <span className="staff-kpi-label">{item.label}</span>
                <span className="staff-kpi-icon">{item.icon}</span>
              </div>
              <div className="staff-kpi-value-row">
                <div className="staff-kpi-value" style={{ color: item.valueColor }}>
                  <AnimatedCount value={item.value} triggerKey={refreshEpoch} />
                </div>
                <span className="staff-kpi-cue" aria-hidden="true">
                  <span>{item.cue}</span>
                  <ArrowRight size={11} strokeWidth={1.75} />
                </span>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      {/* Pending Room Booking Approvals */}
      <Card
        id="section-approvals"
        className={`staff-section-card staff-stagger-card${highlightedSection === 'approvals' ? ' is-highlighted' : ''}`}
        title={
          <span className="staff-card-title">
            <span className="staff-card-title-icon">
              <Calendar size={16} strokeWidth={1.5} />
            </span>
            <span>Pending Approvals Queue</span>
            <span className="staff-count-meta">{groupedPendingBookings.length}</span>
          </span>
        }
        extra={
          <Link to="/rooms" className="staff-header-link">
            <span>Manage Facilities</span>
            <ArrowRight size={14} strokeWidth={1.5} />
          </Link>
        }
      >
        {isMobile ? (
          groupedPendingBookings.length === 0 ? (
            <Empty description="No pending room reservations awaiting approval" />
          ) : (
            <div className="staff-mobile-list">
              {groupedPendingBookings.map((record) => {
                const timeSummary = record.is_recurring_series
                  ? `Every ${dayjs(record.start_time).format('ddd')} · ${dayjs(record.start_time).format('HH:mm')}–${dayjs(record.end_time).format('HH:mm')}`
                  : `${formatDateTime(record.start_time)} → ${formatDateTime(record.end_time)}`;
                const isExiting = exitingBookingIds.has(record.booking_id);

                return (
                  <div
                    key={record.booking_id}
                    className={`staff-mobile-row${isExiting ? ' staff-row-exiting' : ''}`}
                  >
                    <div className="staff-mobile-row-top">
                      <div>
                        <div style={{ fontWeight: 500, color: 'var(--staff-text)', fontSize: 14 }}>
                          {record.location_name}
                        </div>
                        <div className="staff-mono-code">{record.location_code}</div>
                      </div>
                      {record.course_id && (
                        <span className="staff-course-pill">{record.course_id}</span>
                      )}
                    </div>

                    <div style={{ fontSize: 13, color: 'var(--staff-text)' }}>
                      {record.purpose}
                    </div>

                    {record.is_recurring_series && (
                      <div>
                        <span className="staff-series-badge">
                          <span className="staff-status-dot" style={{ background: 'var(--staff-accent)' }} />
                          <span>Entire semester · {record.total_weeks} wks</span>
                        </span>
                      </div>
                    )}

                    <div style={{ fontSize: 12, color: 'var(--staff-text-secondary)' }}>
                      {record.user_name} ({record.user_role})
                    </div>

                    <div className="staff-mono-code" style={{ fontSize: 12 }}>
                      {timeSummary}
                    </div>

                    <div className="staff-mobile-row-actions">
                      <Button
                        type="primary"
                        className="staff-approve-btn"
                        icon={<Check size={14} strokeWidth={1.75} />}
                        loading={actionLoadingId === record.booking_id}
                        onClick={() => handleApproveBooking(record)}
                      >
                        {record.is_recurring_series ? `Approve (${record.total_weeks}w)` : 'Approve'}
                      </Button>
                      <Button
                        danger
                        className="staff-reject-btn"
                        icon={<X size={14} strokeWidth={1.75} />}
                        onClick={() => {
                          setRejectingBookingId(record.booking_id);
                          setRejectReason('');
                        }}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <Table
            dataSource={groupedPendingBookings}
            columns={bookingColumns}
            rowKey="booking_id"
            loading={skeletonTableLoading(showSkeleton, 6, 7)}
            pagination={{ pageSize: 20, hideOnSinglePage: true }}
            locale={{ emptyText: <Empty description="No pending room reservations awaiting approval" /> }}
            size="small"
            tableLayout="fixed"
            className="staff-ops-table"
            rowClassName={(record) =>
              exitingBookingIds.has(record.booking_id) ? 'staff-row-exiting' : ''
            }
          />
        )}
      </Card>

      {/* Two Columns: Active Breakdown Tickets & Rooms Under Maintenance */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={24} xl={14} className="staff-stagger-card">
          <Card
            id="section-tickets"
            className={`staff-section-card${highlightedSection === 'tickets' ? ' is-highlighted' : ''}`}
            title={
              <span className="staff-card-title">
                <span className="staff-card-title-icon">
                  <AlertTriangle size={16} strokeWidth={1.5} />
                </span>
                <span>Active Breakdown Tickets</span>
                <span className="staff-count-meta">{openIssues.length}</span>
              </span>
            }
            extra={
              <Link to="/tickets" className="staff-header-link">
                <span>View All</span>
                <ArrowRight size={14} strokeWidth={1.5} />
              </Link>
            }
          >
            {isMobile ? (
              openIssues.length === 0 ? (
                <Empty description="No open breakdown tickets" />
              ) : (
                <div className="staff-mobile-list">
                  {openIssues.slice(0, 6).map((issue) => (
                    <div
                      key={issue.report_id}
                      className="staff-mobile-row is-clickable"
                      role="button"
                      tabIndex={0}
                      onClick={() => openIssueDrawer(issue)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openIssueDrawer(issue);
                        }
                      }}
                    >
                      <div className="staff-mobile-row-top">
                        <div>
                          <span className="staff-mono-code">#{issue.report_id}</span>
                          <div style={{ fontWeight: 500, color: 'var(--staff-text)', fontSize: 13.5, marginTop: 2 }}>
                            {issue.location_name || issue.device_name || 'Faculty Facility'}
                          </div>
                        </div>
                        <span className={issue.status === 'open' ? 'staff-badge-pulse is-open' : undefined}>
                          <StatusTag status={issue.status} />
                        </span>
                      </div>
                      <Text style={{ fontSize: 13, color: 'var(--staff-text-secondary)' }} ellipsis={{ rows: 2 }}>
                        {issue.description}
                      </Text>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <Table
                dataSource={openIssues}
                columns={issueColumns}
                rowKey="report_id"
                loading={skeletonTableLoading(showSkeleton, 6, 7)}
                pagination={{ pageSize: 20, simple: true, hideOnSinglePage: true }}
                locale={{ emptyText: <Empty description="No open breakdown tickets" /> }}
                size="small"
                tableLayout="fixed"
                className="staff-ops-table staff-interactive-table"
                onRow={(record) => ({
                  onClick: () => openIssueDrawer(record),
                })}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={24} xl={10} className="staff-stagger-card">
          <Card
            id="section-maintenance"
            className={`staff-section-card${highlightedSection === 'maintenance' ? ' is-highlighted' : ''}`}
            title={
              <span className="staff-card-title">
                <span className="staff-card-title-icon">
                  <Wrench size={16} strokeWidth={1.5} />
                </span>
                <span>Rooms Under Maintenance</span>
                <span className="staff-count-meta">{maintenanceLocations.length}</span>
              </span>
            }
            extra={
              <Link to="/rooms" className="staff-header-link">
                <span>Toggle Status</span>
                <ArrowRight size={14} strokeWidth={1.5} />
              </Link>
            }
          >
            {maintenanceLocations.length === 0 ? (
              <Empty description="All rooms are available and operational" />
            ) : (
              <div className="staff-maintenance-list">
                {maintenanceLocations.map(loc => (
                  <div
                    key={loc.location_id}
                    className="staff-maintenance-item"
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedMaintenanceRoom(loc)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedMaintenanceRoom(loc);
                      }
                    }}
                  >
                    <div>
                      <div className="staff-maintenance-title">
                        <span
                          className="staff-status-dot staff-status-dot--pulse"
                          style={{ background: 'var(--staff-warning)' }}
                        />
                        <span>{loc.name}</span>
                      </div>
                      <div className="staff-maintenance-sub">
                        {loc.floor?.startsWith('Blok') ? loc.floor : `Floor ${loc.floor}`} · {loc.code}
                      </div>
                    </div>
                    <span className="staff-badge-pulse is-maintenance">
                      <StatusTag status="Maintenance" />
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* Rejection Modal with input reason */}
      <Modal
        open={Boolean(rejectingBookingId)}
        title={
          groupedPendingBookings.find((booking) => booking.booking_id === rejectingBookingId)?.is_recurring_series
            ? 'Reject Entire Booking Series'
            : 'Reject Booking Request'
        }
        onOk={handleRejectConfirm}
        onCancel={() => setRejectingBookingId(null)}
        okText="Confirm Rejection"
        okButtonProps={{ danger: true, loading: Boolean(actionLoadingId) }}
      >
        <p style={{ color: 'var(--staff-text-secondary)', fontSize: 13 }}>
          Rejecting declines the pending request and releases its requested time slots. For a series, every session in the request will be rejected. This is different from cancelling an already approved series. Please provide a reason:
        </p>
        <Input.TextArea
          rows={3}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
        />
      </Modal>

      {/* Slide-over Breakdown Ticket Detail Drawer */}
      <Drawer
        open={Boolean(selectedIssue)}
        onClose={() => setSelectedIssue(null)}
        width={isMobile ? '100%' : 460}
        title={
          selectedIssue ? (
            <Space size={10} align="center">
              <span className="staff-mono-code" style={{ fontSize: 13 }}>
                #{selectedIssue.report_id}
              </span>
              <span style={{ fontWeight: 600, color: 'var(--staff-text)' }}>
                {selectedIssue.location_name || selectedIssue.device_name || 'Breakdown Ticket'}
              </span>
              <StatusTag status={selectedIssue.status} />
            </Space>
          ) : null
        }
      >
        {selectedIssue && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="staff-drawer-meta-grid">
              <div>
                <div className="staff-drawer-meta-label">Location / Asset</div>
                <div className="staff-drawer-meta-val">
                  {selectedIssue.location_name || selectedIssue.device_name || 'Faculty Facility'}
                </div>
              </div>
              <div>
                <div className="staff-drawer-meta-label">Category</div>
                <div className="staff-drawer-meta-val">{selectedIssue.category || 'General'}</div>
              </div>
              <div>
                <div className="staff-drawer-meta-label">Reported By</div>
                <div className="staff-drawer-meta-val">{selectedIssue.reporter_name || 'Reporter'}</div>
              </div>
              <div>
                <div className="staff-drawer-meta-label">Submitted</div>
                <div className="staff-drawer-meta-val">
                  {selectedIssue.created_at ? formatDateTime(selectedIssue.created_at) : '—'}
                </div>
              </div>
            </div>

            <div>
              <div className="staff-drawer-meta-label" style={{ marginBottom: 6 }}>
                Issue Description
              </div>
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: 'var(--staff-surface-subtle)',
                  border: '1px solid var(--staff-border)',
                  color: 'var(--staff-text)',
                  fontSize: 13.5,
                  lineHeight: 1.5,
                }}
              >
                {selectedIssue.description}
              </div>
            </div>

            {selectedIssue.photo_url && (
              <div>
                <div className="staff-drawer-meta-label" style={{ marginBottom: 6 }}>
                  Attached Photo
                </div>
                <img
                  src={selectedIssue.photo_url}
                  alt={`Ticket #${selectedIssue.report_id} attachment`}
                  style={{
                    width: '100%',
                    maxHeight: 220,
                    objectFit: 'cover',
                    borderRadius: 10,
                    border: '1px solid var(--staff-border)',
                  }}
                />
              </div>
            )}

            <div>
              <div className="staff-drawer-meta-label" style={{ marginBottom: 6 }}>
                Resolution / Technician Notes
              </div>
              <Input.TextArea
                rows={3}
                placeholder="Add diagnostic or resolution notes..."
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
              />
            </div>

            <Space wrap style={{ paddingTop: 4 }}>
              {selectedIssue.status !== 'in_progress' && (
                <Button
                  icon={<Clock size={14} strokeWidth={1.75} />}
                  loading={issueUpdating}
                  onClick={() => handleUpdateIssueStatus('in_progress')}
                >
                  Mark In Progress
                </Button>
              )}
              <Button
                type="primary"
                className="staff-approve-btn"
                icon={<CheckCircle2 size={14} strokeWidth={1.75} />}
                loading={issueUpdating}
                onClick={() => handleUpdateIssueStatus('resolved')}
              >
                Mark Resolved
              </Button>
              <Link to="/tickets">
                <Button icon={<ExternalLink size={14} strokeWidth={1.5} />}>
                  Full Ticket Desk
                </Button>
              </Link>
            </Space>
          </div>
        )}
      </Drawer>

      {/* Room Maintenance Quick-Action Modal */}
      <Modal
        open={Boolean(selectedMaintenanceRoom)}
        onCancel={() => setSelectedMaintenanceRoom(null)}
        title={
          selectedMaintenanceRoom ? (
            <Space size={8} align="center">
              <Wrench size={16} strokeWidth={1.6} style={{ color: 'var(--staff-warning)' }} />
              <span>{selectedMaintenanceRoom.name}</span>
              <StatusTag status="Maintenance" />
            </Space>
          ) : null
        }
        footer={[
          <Button key="close" onClick={() => setSelectedMaintenanceRoom(null)}>
            Cancel
          </Button>,
          <Button
            key="restore"
            type="primary"
            className="staff-approve-btn"
            icon={<CheckCircle2 size={15} strokeWidth={1.75} />}
            loading={roomUpdating}
            onClick={() => handleToggleRoomStatus(selectedMaintenanceRoom, 'available')}
          >
            Mark as Available
          </Button>,
        ]}
      >
        {selectedMaintenanceRoom && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="staff-mono-code" style={{ fontSize: 12 }}>
              {selectedMaintenanceRoom.floor?.startsWith('Blok')
                ? selectedMaintenanceRoom.floor
                : `Floor ${selectedMaintenanceRoom.floor}`}{' '}
              · {selectedMaintenanceRoom.code}
            </div>
            <p style={{ margin: 0, color: 'var(--staff-text-secondary)', fontSize: 13.5, lineHeight: 1.5 }}>
              This room is currently offline for maintenance and hidden from new bookings. Restoring it to{' '}
              <strong style={{ color: 'var(--staff-text)' }}>Available</strong> will immediately re-enable scheduling.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
