import Table from './PortalTable';
import React, { useState, useMemo } from 'react';
import {
  Card,
  Tag,
  Button,
  Select,
  Space,
  Typography,
  Tooltip,
  Modal,
  Descriptions,
  Empty,
  message,
  Dropdown,
  Popconfirm,
} from 'antd';
import {
  CalendarOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  BookOutlined,
  PlusOutlined,
  CheckCircleOutlined,
  StopOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import StatusTag from './StatusTag';

const { Title, Text } = Typography;

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function WeeklyTimetable({
  bookings = [],
  attendanceLogs = [],
  onBookSlot,
  onRefresh,
  lecturerName = 'Lecturer'
}) {
  const [selectedDay, setSelectedDay] = useState('All');
  const [selectedCourse, setSelectedCourse] = useState('All');
  const [selectedSession, setSelectedSession] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  // Extract distinct course list for filter
  const courseOptions = useMemo(() => {
    const set = new Set();
    bookings.forEach(b => {
      if (b.course_id && b.status !== 'rejected') set.add(b.course_id);
    });
    return [
      { value: 'All', label: 'All Courses' },
      ...Array.from(set).map(c => ({ value: c, label: c }))
    ];
  }, [bookings]);

  // Consolidate recurring bookings into unique timetable class items
  // Only show approved and pending bookings — rejected are excluded from timetable (shown in bell notifications)
  const consolidatedTimetableItems = useMemo(() => {
    const groupMap = new Map();
    const result = [];

    bookings.forEach(b => {
      // *** Exclude rejected bookings from the timetable entirely ***
      if (b.status === 'rejected') return;

      // Filter by course
      if (selectedCourse !== 'All' && b.course_id !== selectedCourse) return;

      const gId = b.recurrence_group_id;

      if (gId) {
        if (!groupMap.has(gId)) {
          const item = {
            ...b,
            is_recurring_series: true,
            total_weeks: 1,
            first_date: b.start_time,
            last_date: b.start_time,
            all_sessions: [b],
            day_index: dayjs(b.start_time).day(),
            day_name: DAY_NAMES[dayjs(b.start_time).day()],
          };
          groupMap.set(gId, item);
          result.push(item);
        } else {
          const existing = groupMap.get(gId);
          existing.total_weeks += 1;
          existing.all_sessions.push(b);
          if (new Date(b.start_time) < new Date(existing.first_date)) {
            existing.first_date = b.start_time;
          }
          if (new Date(b.start_time) > new Date(existing.last_date)) {
            existing.last_date = b.start_time;
          }
        }
      } else {
        result.push({
          ...b,
          is_recurring_series: false,
          day_index: dayjs(b.start_time).day(),
          day_name: DAY_NAMES[dayjs(b.start_time).day()],
          first_date: b.start_time,
          last_date: b.end_time,
          all_sessions: [b],
        });
      }
    });

    // Filter by day of week (strictly Monday - Friday, excluding weekends)
    return result.filter(item => {
      if (item.day_index === 0 || item.day_index === 6) return false;
      if (selectedDay !== 'All' && item.day_name !== selectedDay) return false;
      return true;
    }).sort((a, b) => {
      return new Date(a.created_at) - new Date(b.created_at) || a.booking_id - b.booking_id;
    });
  }, [bookings, selectedDay, selectedCourse]);

  const attendanceByBookingId = useMemo(() => new Map(
    attendanceLogs.map((log) => [String(log.booking_id), log])
  ), [attendanceLogs]);

  const timetableWithAttendance = useMemo(() => consolidatedTimetableItems.map((item) => ({
    ...item,
    attendanceLog: attendanceByBookingId.get(String(item.booking_id)),
  })), [consolidatedTimetableItems, attendanceByBookingId]);

  // Calculate stats (only approved/pending shown in table)
  const totalWeeklyHours = useMemo(() => {
    let total = 0;
    consolidatedTimetableItems.forEach(item => {
      if (item.status === 'approved' || item.status === 'pending') {
        const start = dayjs(item.start_time);
        const end = dayjs(item.end_time);
        const diffHrs = end.diff(start, 'minute') / 60;
        total += Math.max(diffHrs, 1);
      }
    });
    return total;
  }, [consolidatedTimetableItems]);

  const uniqueCoursesCount = useMemo(() => {
    const set = new Set();
    consolidatedTimetableItems.forEach(item => {
      if (item.course_id) set.add(item.course_id);
    });
    return set.size;
  }, [consolidatedTimetableItems]);

  // ── Cancel one specific week occurrence ──────────────────────────────────
  async function handleCancelWeek(bookingId) {
    setCancellingId(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/cancel-week`, {
        method: 'PATCH',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        message.error(data.error || 'Failed to cancel session.');
      } else {
        message.success(data.message || 'Session cancelled successfully.');
        setSelectedSession(null);
        if (onRefresh) onRefresh();
      }
    } catch {
      message.error('Network error cancelling session.');
    } finally {
      setCancellingId(null);
    }
  }

  // ── Cancel entire recurring series ───────────────────────────────────────
  async function handleCancelSeries(groupId) {
    setCancellingId(groupId);
    try {
      const res = await fetch(`/api/bookings/recurring/${groupId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'cancel' }),
      });
      const data = await res.json();
      if (!res.ok) {
        message.error(data.error || 'Failed to cancel series.');
      } else {
        message.success(data.message || 'Series cancelled successfully.');
        setSelectedSession(null);
        if (onRefresh) onRefresh();
      }
    } catch {
      message.error('Network error cancelling series.');
    } finally {
      setCancellingId(null);
    }
  }

  const columns = [
    {
      title: 'Day & Date',
      key: 'day_and_date',
      width: 145,
      render: (_, record) => {
        const startD = dayjs(record.start_time);
        const dayName = record.day_name;
        const dateStr = startD.format('DD/MM/YYYY');

        return (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontWeight: 800,
                  fontSize: 13,
                  color: '#1E3A8A',
                  whiteSpace: 'nowrap',
                }}
              >
                {record.is_recurring_series ? `Every ${dayName}` : dayName}
              </span>
              {record.is_recurring_series && (
                <Tag color="purple" style={{ fontSize: 10, margin: 0, fontWeight: 700, borderRadius: 6 }}>
                  {record.total_weeks} Wks
                </Tag>
              )}
            </div>

            <div style={{ fontSize: 11, color: '#64748B', marginTop: 3, whiteSpace: 'nowrap' }}>
              {record.is_recurring_series ? (
                <span>
                  {dayjs(record.first_date).format('DD/MM/YYYY')} → {dayjs(record.last_date).format('DD/MM/YYYY')}
                </span>
              ) : (
                <span>Date: <strong style={{ color: '#334155' }}>{dateStr}</strong></span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Time Window',
      key: 'time_window',
      width: 145,
      render: (_, record) => {
        const start = dayjs(record.start_time);
        const end = dayjs(record.end_time);
        const durationHrs = Math.max(end.diff(start, 'minute') / 60, 1);

        return (
          <div>
            <div style={{ fontWeight: 700, color: '#0F172A', fontSize: 12, fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
              <ClockCircleOutlined style={{ color: '#2563EB', marginRight: 4 }} />
              {start.format('HH:mm')} → {end.format('HH:mm')}
            </div>
            <div style={{ fontSize: 11, color: '#64748B', marginTop: 2, whiteSpace: 'nowrap' }}>
              Duration: {durationHrs} {durationHrs === 1 ? 'Hour' : 'Hours'}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Course Code',
      dataIndex: 'course_id',
      key: 'course_id',
      width: 115,
      render: (courseId) => (
        courseId ? (
          <Tag color="cyan" style={{ fontWeight: 800, padding: '2px 6px', fontSize: 11, borderRadius: 6 }}>
            {courseId.toUpperCase()}
          </Tag>
        ) : (
          <Tag color="blue" style={{ fontSize: 11, borderRadius: 6 }}>Practical</Tag>
        )
      ),
    },
    {
      title: 'Course Name',
      key: 'course_name',
      width: 170,
      render: (_, record) => {
        const fallback = record.purpose?.includes('(') ? record.purpose.split('(')[0].trim() : record.purpose;
        const displayName = record.course_name || fallback || 'Academic Course';
        return (
          <span style={{ fontWeight: 700, color: '#0F172A', fontSize: 13 }}>
            {displayName}
          </span>
        );
      },
    },
    {
      title: 'Facility / Room',
      key: 'location',
      width: 185,
      render: (_, record) => (
        <div>
          <div style={{ fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: 4 }}>
            <EnvironmentOutlined style={{ color: '#1E3A8A', fontSize: 12, flexShrink: 0 }} />
            <span style={{ fontSize: 12 }}>{record.location_name}</span>
          </div>
          <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
            <Tag style={{ fontSize: 10, margin: 0, padding: '0 4px' }}>{record.location_code}</Tag>
            {record.location_floor && (
              <span style={{ marginLeft: 6, whiteSpace: 'nowrap' }}>
                {record.location_floor?.startsWith('Blok') ? record.location_floor : `Floor ${record.location_floor}`}
              </span>
            )}
            {record.location_capacity && (
              <span style={{ marginLeft: 6, whiteSpace: 'nowrap' }}>• Cap: {record.location_capacity}</span>
            )}
          </div>
        </div>
      ),
    },
    // Status column: only rendered when approved
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 105,
      render: (status) => {
        if (status === 'approved') {
          return <StatusTag status="approved" />;
        }
        // For pending or other non-rejected statuses, still show
        if (status === 'pending') {
          return <StatusTag status="pending" />;
        }
        return null;
      },
    },
    {
      title: 'QR Attendance',
      key: 'attendance',
      width: 135,
      render: (_, record) => {
        const log = record.attendanceLog;
        if (!log) return <Tag color="default">Not scanned</Tag>;
        if (log.attendance_status === 'on_time') return <Tag color="success">Attended</Tag>;
        if (log.attendance_status === 'late') return <Tag color="warning">Late ({log.late_minutes ? `+${log.late_minutes}m` : 'Late'})</Tag>;
        if (log.attendance_status === 'pending_checkin') return <Tag color="processing">Pending QR scan</Tag>;
        return <Tag color="error">Missed / absent</Tag>;
      },
    },
    {
      title: 'Action',
      key: 'actions',
      width: 115,
      render: (_, record) => {
        const gId = record.recurrence_group_id;
        const isActive = record.status === 'approved' || record.status === 'pending';
        const isCancelled = record.status === 'cancelled';

        // Build cancel menu items
        const cancelMenuItems = [];

        if (isActive) {
          // "Cancel This Week" — targets the representative booking_id
          cancelMenuItems.push({
            key: 'cancel-week',
            label: (
              <Popconfirm
                title="Cancel This Week"
                description={`Cancel the session on ${dayjs(record.start_time).format('ddd, DD MMM YYYY')}?`}
                onConfirm={() => handleCancelWeek(record.booking_id)}
                okText="Yes, Cancel"
                cancelText="No"
                okButtonProps={{ danger: true }}
              >
                <span style={{ color: '#B45309' }}>Cancel This Week</span>
              </Popconfirm>
            ),
          });
        }

        if (gId && isActive) {
          cancelMenuItems.push({
            key: 'cancel-series',
            label: (
              <Popconfirm
                title="Cancel Entire Series"
                description="Cancel ALL remaining weeks of this recurring series? This cannot be undone."
                onConfirm={() => handleCancelSeries(gId)}
                okText="Yes, Cancel All"
                cancelText="No"
                okButtonProps={{ danger: true }}
              >
                <span style={{ color: '#DC2626' }}>Cancel Entire Series</span>
              </Popconfirm>
            ),
          });
        }

        return (
          <Space size={6}>
            <Tooltip title="View Details">
              <Button
                size="small"
                icon={<EyeOutlined />}
                aria-label="View Details"
                onClick={() => setSelectedSession(record)}
              />
            </Tooltip>

            {!isCancelled && cancelMenuItems.length > 0 && (
              <Dropdown
                menu={{ items: cancelMenuItems }}
                trigger={['click']}
                disabled={cancellingId === record.booking_id || cancellingId === gId}
              >
                <Tooltip title="Cancel Session">
                  <Button
                    size="small"
                    danger
                    icon={<StopOutlined />}
                    aria-label="Cancel Session"
                    loading={cancellingId === record.booking_id || cancellingId === gId}
                  />
                </Tooltip>
              </Dropdown>
            )}

            {isCancelled && (
              <Tag color="default" style={{ fontSize: 10, marginInlineEnd: 0 }}>Cancelled</Tag>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div className="weekly-timetable-container" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Main Timetable Card */}
      <Card
        className="weekly-timetable-card"
        title={
          <div className="weekly-timetable-card__title">
            <div className="weekly-timetable-card__icon">
              <CalendarOutlined style={{ fontSize: 16 }} />
            </div>
            <div className="weekly-timetable-card__heading">
              <div className="weekly-timetable-card__name">
                Teaching timetable & QR attendance
              </div>
              <div className="weekly-timetable-card__subtitle">
                Assigned room sessions, booking status, and QR attendance
              </div>
            </div>
          </div>
        }
        bordered={false}
      >
        {/* KPI Strip & Control Toolbar */}
        <div className="weekly-timetable-toolbar">
          {/* Summary Badges — only Teaching Load & Active Courses */}
          <div className="weekly-timetable-stats">
            <div className="weekly-timetable-stat-pill">
              <ClockCircleOutlined style={{ color: '#6B7487', flexShrink: 0 }} />
              <span className="weekly-timetable-stat-pill__label">Teaching load</span>
              <span className="weekly-timetable-stat-pill__value">{totalWeeklyHours} hrs/week</span>
            </div>

            <div className="weekly-timetable-stat-pill">
              <BookOutlined style={{ color: '#6B7487', flexShrink: 0 }} />
              <span className="weekly-timetable-stat-pill__label">Active courses</span>
              <span className="weekly-timetable-stat-pill__value">{uniqueCoursesCount}</span>
            </div>
          </div>

          {/* Filters Bar — Day and Course only */}
          <div className="weekly-timetable-filters">
            <Select
              value={selectedDay}
              onChange={setSelectedDay}
              style={{ width: 150 }}
              size="middle"
              options={[
                { value: 'All', label: 'All Days (Mon - Fri)' },
                { value: 'Monday', label: 'Monday' },
                { value: 'Tuesday', label: 'Tuesday' },
                { value: 'Wednesday', label: 'Wednesday' },
                { value: 'Thursday', label: 'Thursday' },
                { value: 'Friday', label: 'Friday' },
              ]}
            />

            <Select
              value={selectedCourse}
              onChange={setSelectedCourse}
              style={{ width: 140 }}
              options={courseOptions}
              size="middle"
            />
          </div>
        </div>

        {/* Desktop Table (md and above) */}
        <div className="lecturer-table-desktop">
          <Table
            dataSource={timetableWithAttendance}
            columns={columns}
            rowKey={(r) => r.recurrence_group_id || r.booking_id}
            pagination={{ pageSize: 20 }}
            size="middle"
            scroll={{ x: 960 }}
            style={{ width: '100%' }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    <div style={{ padding: '16px 0' }}>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#0F172A', marginBottom: 4 }}>
                        No approved classes scheduled
                      </div>
                      <div style={{ color: '#64748B', fontSize: 12, marginBottom: 16 }}>
                        When a booking is approved, its date, time window, and venue will appear here.
                      </div>
                      {onBookSlot && (
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          onClick={() => onBookSlot()}
                          style={{ fontWeight: 600, background: '#1E3A8A' }}
                        >
                          Book Class Slot
                        </Button>
                      )}
                    </div>
                  }
                />
              ),
            }}
          />
        </div>

        {/* Mobile Stacked Card List (below md) */}
        <div className="lecturer-cards-mobile">
          {timetableWithAttendance.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <div style={{ padding: '16px 0' }}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
                    No approved classes scheduled
                  </div>
                  <div style={{ color: '#64748B', fontSize: 12, marginBottom: 16 }}>
                    When a booking is approved, its date, time window, and venue will appear here.
                  </div>
                  {onBookSlot && (
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => onBookSlot()}
                      style={{ fontWeight: 600, background: '#1E3A8A', minHeight: 44 }}
                    >
                      Book Class Slot
                    </Button>
                  )}
                </div>
              }
            />
          ) : (
            <div className="lecturer-card-list">
              {timetableWithAttendance.map((record) => {
                const start = dayjs(record.start_time);
                const end = dayjs(record.end_time);
                const durationHrs = Math.max(end.diff(start, 'minute') / 60, 1);
                const fallback = record.purpose?.includes('(') ? record.purpose.split('(')[0].trim() : record.purpose;
                const displayName = record.course_name || fallback || 'Academic Course';
                const log = record.attendanceLog;
                const gId = record.recurrence_group_id;
                const isActive = record.status === 'approved' || record.status === 'pending';
                const isCancelled = record.status === 'cancelled';

                const cancelMenuItems = [];
                if (isActive) {
                  cancelMenuItems.push({
                    key: 'cancel-week',
                    label: (
                      <Popconfirm
                        title="Cancel This Week"
                        description={`Cancel the session on ${start.format('ddd, DD MMM YYYY')}?`}
                        onConfirm={() => handleCancelWeek(record.booking_id)}
                        okText="Yes, Cancel"
                        cancelText="No"
                        okButtonProps={{ danger: true }}
                      >
                        <span style={{ color: '#B45309' }}>Cancel This Week</span>
                      </Popconfirm>
                    ),
                  });
                }
                if (gId && isActive) {
                  cancelMenuItems.push({
                    key: 'cancel-series',
                    label: (
                      <Popconfirm
                        title="Cancel Entire Series"
                        description="Cancel ALL remaining weeks of this recurring series? This cannot be undone."
                        onConfirm={() => handleCancelSeries(gId)}
                        okText="Yes, Cancel All"
                        cancelText="No"
                        okButtonProps={{ danger: true }}
                      >
                        <span style={{ color: '#DC2626' }}>Cancel Entire Series</span>
                      </Popconfirm>
                    ),
                  });
                }

                let attendanceTag = <Tag color="default" style={{ margin: 0 }}>Not scanned</Tag>;
                if (log?.attendance_status === 'on_time') {
                  attendanceTag = <Tag color="success" style={{ margin: 0 }}>Attended</Tag>;
                } else if (log?.attendance_status === 'late') {
                  attendanceTag = <Tag color="warning" style={{ margin: 0 }}>Late ({log.late_minutes ? `+${log.late_minutes}m` : 'Late'})</Tag>;
                } else if (log?.attendance_status === 'pending_checkin') {
                  attendanceTag = <Tag color="processing" style={{ margin: 0 }}>Pending QR scan</Tag>;
                } else if (log) {
                  attendanceTag = <Tag color="error" style={{ margin: 0 }}>Missed / absent</Tag>;
                }

                return (
                  <div key={gId || record.booking_id} className="lecturer-mobile-card">
                    {/* Top: Course Code + Course Name and Status */}
                    <div className="lecturer-mobile-card__top">
                      <div className="lecturer-mobile-card__title-group">
                        <div className="lecturer-mobile-card__title-line">
                          {record.course_id ? (
                            <Tag color="cyan" style={{ fontWeight: 700, margin: 0, fontSize: 10.5, borderRadius: 5, lineHeight: '18px', padding: '0 6px' }}>
                              {record.course_id.toUpperCase()}
                            </Tag>
                          ) : (
                            <Tag color="blue" style={{ margin: 0, fontSize: 10.5, borderRadius: 5, lineHeight: '18px', padding: '0 6px' }}>Practical</Tag>
                          )}
                          <span className="lecturer-mobile-card__title">{displayName}</span>
                        </div>
                      </div>
                      {(record.status === 'approved' || record.status === 'pending') && (
                        <StatusTag status={record.status} />
                      )}
                    </div>

                    {/* Middle: Day & Date + Time Window (borderless) */}
                    <div className="lecturer-mobile-card__meta-grid">
                      <div className="lecturer-mobile-card__meta-item">
                        <span className="lecturer-mobile-card__value">
                          {record.is_recurring_series ? `Every ${record.day_name}` : record.day_name}
                          {record.is_recurring_series && (
                            <Tag color="purple" style={{ fontSize: 10, marginInlineStart: 5, marginInlineEnd: 0, fontWeight: 600, borderRadius: 4, lineHeight: '16px', padding: '0 4px' }}>
                              {record.total_weeks} Wks
                            </Tag>
                          )}
                        </span>
                        <span className="lecturer-mobile-card__label">
                          {record.is_recurring_series
                            ? `${dayjs(record.first_date).format('DD/MM/YYYY')} → ${dayjs(record.last_date).format('DD/MM/YYYY')}`
                            : start.format('DD/MM/YYYY')}
                        </span>
                      </div>

                      <div className="lecturer-mobile-card__meta-item">
                        <span className="lecturer-mobile-card__value lecturer-mobile-card__value--mono">
                          <ClockCircleOutlined style={{ color: '#2563EB', marginRight: 4 }} />
                          {start.format('HH:mm')} → {end.format('HH:mm')}
                        </span>
                        <span className="lecturer-mobile-card__label">
                          {durationHrs} {durationHrs === 1 ? 'Hour' : 'Hours'}
                        </span>
                      </div>
                    </div>

                    {/* Facility / Room */}
                    <div className="lecturer-mobile-card__location-meta">
                      <EnvironmentOutlined style={{ color: '#1E3A8A', fontSize: 12, flexShrink: 0 }} />
                      <span className="lecturer-mobile-card__location">{record.location_name}</span>
                      <span>· {record.location_code}</span>
                      {record.location_floor && (
                        <span>
                          · {record.location_floor.startsWith('Blok') ? record.location_floor : `Floor ${record.location_floor}`}
                        </span>
                      )}
                      {record.location_capacity && <span>· Cap {record.location_capacity}</span>}
                    </div>

                    {/* Footer: QR Attendance + icon-only Actions */}
                    <div className="lecturer-mobile-card__footer">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {attendanceTag}
                      </div>

                      <div className="lecturer-mobile-card__actions">
                        <Button
                          className="lecturer-mobile-card__icon-btn"
                          icon={<EyeOutlined />}
                          aria-label="View details"
                          title="View details"
                          onClick={() => setSelectedSession(record)}
                        />

                        {!isCancelled && cancelMenuItems.length > 0 && (
                          <Dropdown
                            menu={{ items: cancelMenuItems }}
                            trigger={['click']}
                            disabled={cancellingId === record.booking_id || cancellingId === gId}
                          >
                            <Button
                              className="lecturer-mobile-card__icon-btn"
                              danger
                              icon={<StopOutlined />}
                              aria-label="Cancel session"
                              title="Cancel session"
                              loading={cancellingId === record.booking_id || cancellingId === gId}
                            />
                          </Dropdown>
                        )}

                        {isCancelled && (
                          <Tag color="default" style={{ fontSize: 11, margin: 0 }}>Cancelled</Tag>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {/* Class Session Detail Modal */}
      <Modal
        open={Boolean(selectedSession)}
        onCancel={() => setSelectedSession(null)}
        footer={[
          <Button key="close" onClick={() => setSelectedSession(null)}>
            Close
          </Button>,

          // Cancel This Week — always show for active sessions that haven't started yet
          selectedSession?.status !== 'cancelled' &&
          new Date(selectedSession?.start_time) > new Date() && (
            <Popconfirm
              key="cancel-week"
              title="Cancel This Week"
              description={`Cancel the session on ${dayjs(selectedSession?.start_time).format('ddd, DD MMM YYYY')}?`}
              onConfirm={() => handleCancelWeek(selectedSession?.booking_id)}
              okText="Yes, Cancel"
              cancelText="No"
              okButtonProps={{ danger: true }}
            >
              <Button
                danger
                icon={<StopOutlined />}
                loading={cancellingId === selectedSession?.booking_id}
              >
                Cancel This Week
              </Button>
            </Popconfirm>
          ),

          // Cancel Entire Series — only if it's recurring
          selectedSession?.recurrence_group_id &&
          selectedSession?.status !== 'cancelled' && (
            <Popconfirm
              key="cancel-series"
              title="Cancel Entire Series"
              description="Cancel ALL remaining weeks of this recurring series? This cannot be undone."
              onConfirm={() => handleCancelSeries(selectedSession?.recurrence_group_id)}
              okText="Yes, Cancel All"
              cancelText="No"
              okButtonProps={{ danger: true }}
            >
              <Button
                danger
                type="primary"
                icon={<ExclamationCircleOutlined />}
                loading={cancellingId === selectedSession?.recurrence_group_id}
                style={{ background: '#DC2626', borderColor: '#DC2626' }}
              >
                Cancel Entire Series
              </Button>
            </Popconfirm>
          ),
        ]}
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOutlined style={{ color: '#1E3A8A' }} />
            <span>Class Session Details</span>
          </div>
        }
      >
        {selectedSession && (
          <Descriptions column={1} bordered size="small" style={{ marginTop: 12 }}>
            <Descriptions.Item label="Course Code">
              <Tag color="cyan" style={{ fontWeight: 800 }}>
                {selectedSession.course_id ? selectedSession.course_id.toUpperCase() : 'N/A'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Course Name">
              <strong>{selectedSession.course_name || selectedSession.purpose}</strong>
            </Descriptions.Item>
            <Descriptions.Item label="Class Purpose / Title">
              {selectedSession.purpose}
            </Descriptions.Item>
            <Descriptions.Item label="Lecturer">
              {lecturerName}
            </Descriptions.Item>
            <Descriptions.Item label="Facility / Venue">
              <strong>{selectedSession.location_name}</strong> ({selectedSession.location_code})
              {selectedSession.location_floor && (
                <span style={{ color: '#64748B', marginLeft: 6 }}>
                  • {selectedSession.location_floor?.startsWith('Blok') ? selectedSession.location_floor : `Floor ${selectedSession.location_floor}`}
                </span>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Weekly Schedule">
              <strong>Every {selectedSession.day_name}</strong> • {dayjs(selectedSession.start_time).format('HH:mm')} → {dayjs(selectedSession.end_time).format('HH:mm')}
            </Descriptions.Item>
            <Descriptions.Item label="Date Span">
              {dayjs(selectedSession.first_date).format('DD/MM/YYYY')} → {dayjs(selectedSession.last_date).format('DD/MM/YYYY')} ({selectedSession.total_weeks || 1} weeks)
            </Descriptions.Item>
            <Descriptions.Item label="Approval Status">
              <StatusTag status={selectedSession.status} />
            </Descriptions.Item>
            {selectedSession.series_status && (
              <Descriptions.Item label="Series Status">
                <Tag color={selectedSession.series_status === 'active' ? 'green' : 'orange'}>
                  {selectedSession.series_status.toUpperCase()}
                </Tag>
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>

      {/* Embedded Print CSS */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .weekly-timetable-container, .weekly-timetable-container * {
            visibility: visible;
          }
          .weekly-timetable-container {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .ant-btn, .ant-select {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
