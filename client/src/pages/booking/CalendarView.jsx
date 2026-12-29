import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, Calendar, Select, Button, Tag, Space, Typography, Row, Col, Alert, Badge, Empty, Grid } from 'antd';
import { PlusOutlined, InfoCircleOutlined, ClockCircleOutlined, UserOutlined, IdcardOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useAuth } from '../../context/AuthContext';
import BookRoomModal from './BookRoomModal';
import StatusTag from '../../components/StatusTag';
import PageHeader from '../../components/PageHeader';
import useDelayedLoading from '../../hooks/useDelayedLoading';
import { Skeleton, SkeletonPageHeader, SkeletonTable } from '../../components/ui/skeleton';


const { Text } = Typography;
const { useBreakpoint } = Grid;

export default function CalendarView() {
  const { user, isStudent, isLecturer, isStaff } = useAuth();
  const canViewBookingIdentity = ['technician', 'manager'].includes(user?.role);
  const [searchParams] = useSearchParams();
  const screens = useBreakpoint();
  const isMobile = screens.md === false;

  const [bookings, setBookings] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [selectedFloor, setSelectedFloor] = useState('All');
  const [selectedLocationId, setSelectedLocationId] = useState('All');
  const [selectedDate, setSelectedDate] = useState(dayjs());
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [modalInitialLocation, setModalInitialLocation] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const [bookRes, locRes] = await Promise.all([
        fetch('/api/bookings'),
        fetch('/api/locations'),
      ]);
      const bookData = await bookRes.json();
      const locData = await locRes.json();
      if (bookData.success) setBookings(bookData.bookings);
      if (locData.success) {
        setLocations(locData.locations);

        // Check if redirected from QR Code or link to book a specific room
        const targetCode = searchParams.get('code');
        const targetLocId = searchParams.get('location_id') || searchParams.get('room');
        const shouldBook = searchParams.get('book') === 'true' || Boolean(targetCode || targetLocId);

        if (targetCode || targetLocId) {
          const matched = locData.locations.find(l =>
            (targetCode && l.code.toUpperCase() === targetCode.toUpperCase()) ||
            (targetLocId && String(l.location_id) === String(targetLocId))
          );
          if (matched) {
            setSelectedLocationId(String(matched.location_id));
            if (matched.floor) setSelectedFloor(matched.floor);
            if (shouldBook) {
              setModalInitialLocation(matched);
              setIsBookModalOpen(true);
            }
          }
        }
      }
    } catch (err) {
      console.error('Error fetching calendar bookings:', err);
    } finally {
      setLoading(false);
    }
  }

  // Auto-hide maintenance rooms from calendar selector (Section 8)
  const maintenanceRooms = useMemo(() => {
    return locations.filter(l => l.status === 'maintenance');
  }, [locations]);

  const activeLocations = useMemo(() => {
    return locations.filter(l => l.status !== 'maintenance' && l.category?.toLowerCase() !== 'staff lounge');
  }, [locations]);

  // Filter bookings based on selected floor, location, and non-cancelled status
  const filteredBookings = useMemo(() => {
    return bookings.filter(b => {
      if (b.status === 'rejected' || b.status === 'cancelled') return false;
      if (selectedFloor !== 'All' && b.location_floor !== selectedFloor) return false;
      if (selectedLocationId !== 'All' && String(b.location_id) !== String(selectedLocationId)) return false;
      return true;
    });
  }, [bookings, selectedFloor, selectedLocationId]);

  // Map dates with active reservations for quick dot indicators on mobile calendar
  const bookedDatesMap = useMemo(() => {
    const map = new Map();
    for (const b of filteredBookings) {
      const dateStr = dayjs(b.start_time).format('YYYY-MM-DD');
      const existing = map.get(dateStr) || { approved: false, pending: false, count: 0 };
      if (b.status === 'approved') existing.approved = true;
      else existing.pending = true;
      existing.count += 1;
      map.set(dateStr, existing);
    }
    return map;
  }, [filteredBookings]);

  // Compact mobile date cell with subtle reservation indicator dot underneath the date number
  const mobileFullCellRender = (value, info) => {
    if (info.type !== 'date') return info.originNode;
    const dateStr = value.format('YYYY-MM-DD');
    const bookingInfo = bookedDatesMap.get(dateStr);
    const isSelected = value.isSame(selectedDate, 'day');
    const isToday = value.isSame(dayjs(), 'day');

    return (
      <div
        className={`ant-picker-cell-inner ant-picker-calendar-date calendar-mobile-date-cell${
          isSelected ? ' is-selected' : ''
        }${isToday ? ' is-today' : ''}${bookingInfo ? ' has-booking' : ''}`}
      >
        <div className="ant-picker-calendar-date-value calendar-mobile-date-cell__value">
          {value.date()}
        </div>
        {bookingInfo && (
          <div className="calendar-mobile-date-cell__dots" aria-hidden="true">
            {bookingInfo.approved && <span className="calendar-dot is-approved" />}
            {bookingInfo.pending && <span className="calendar-dot is-pending" />}
          </div>
        )}
      </div>
    );
  };

  // Calendar date cell renderer (desktop)
  const dateCellRender = (value) => {
    const dateStr = value.format('YYYY-MM-DD');
    const dayBookings = filteredBookings.filter(b => {
      const bDate = dayjs(b.start_time).format('YYYY-MM-DD');
      return bDate === dateStr;
    });

    if (dayBookings.length === 0) return null;

    return (
      <div style={{ maxHeight: 75, overflowY: 'auto' }}>
        {dayBookings.map(b => {
          const lecturerLabel = b.lecturer_name || (b.user_role === 'lecturer' ? b.user_name : null);
          const studentMatric = b.user_role === 'student' ? b.matric_or_staff_id : null;
          const staffTooltipSuffix = canViewBookingIdentity
            ? `${lecturerLabel ? ` • Lecturer: ${lecturerLabel}` : ''}${studentMatric ? ` • Student Matric: ${studentMatric}` : ''}`
            : '';

          return (
            <div
              key={b.booking_id}
              style={{
                fontSize: 11,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                marginBottom: 2,
                padding: '1px 4px',
                borderRadius: 4,
                background: b.status === 'approved' ? '#ECFDF5' : '#FFFBEB',
                color: b.status === 'approved' ? '#065F46' : '#92400E',
                border: `1px solid ${b.status === 'approved' ? '#A7F3D0' : '#FDE68A'}`,
              }}
              title={`${b.location_name}: ${b.purpose} (${dayjs(b.start_time).format('HH:mm')} - ${dayjs(b.end_time).format('HH:mm')})${staffTooltipSuffix}`}
            >
              <Badge status={b.status === 'approved' ? 'success' : 'warning'} />
              <span style={{ fontWeight: 600 }}>{b.location_code || b.location_name}</span>:{' '}
              {dayjs(b.start_time).format('HH:mm')}
              {canViewBookingIdentity && (
                <span style={{ marginLeft: 4, fontSize: 10, opacity: 0.9 }}>
                  • {studentMatric ? `${studentMatric}${lecturerLabel ? ` (${lecturerLabel})` : ''}` : (lecturerLabel || b.user_name)}
                </span>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // Selected date's detailed agenda
  const selectedDateBookings = useMemo(() => {
    const dateStr = selectedDate.format('YYYY-MM-DD');
    return filteredBookings.filter(b => dayjs(b.start_time).format('YYYY-MM-DD') === dateStr);
  }, [filteredBookings, selectedDate]);

  if (loading && showSkeleton) {
    return <div className="fms-skeleton-booking-page" aria-busy="true" aria-label="Loading bookings"><SkeletonPageHeader /><div className="fms-skeleton-card"><Skeleton className="fms-skeleton-title" /><SkeletonTable rows={5} columns={7} /></div><div className="fms-skeleton-dashboard-panels"><div className="fms-skeleton-card"><Skeleton className="fms-skeleton-title" /><SkeletonTable rows={4} columns={3} /></div><div className="fms-skeleton-card"><Skeleton className="fms-skeleton-title" /><SkeletonTable rows={4} columns={2} /></div></div></div>;
  }
  if (loading) return <div className="fms-loading-reserved-space" aria-busy="true" />;

  return (
    <div className="student-portal-page student-portal-calendar">
      <PageHeader
        title="Facility Booking Calendar"
        subtitle="Timetable of laboratory and classroom reservations across FSKTM"
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            size="large"
            className="calendar-request-btn"
            onClick={() => setIsBookModalOpen(true)}
          >
            {isLecturer || isStaff ? 'Book lab or room' : 'Request room booking'}
          </Button>
        }
      />

      {/* Auto-sync Maintenance Warning Banner */}
      {maintenanceRooms.length > 0 && (
        <Alert
          type="info"
          showIcon
          icon={<InfoCircleOutlined />}
          message="Maintenance policy"
          description={`${maintenanceRooms.length} room(s) under active maintenance are hidden from booking selection.`}
        />
      )}

      {/* Filter Row */}
      <Card bordered={false} className="calendar-filter-card">
        <Row gutter={[16, 16]} align="middle" className="calendar-filter-row">
          <Col xs={12} sm={12} md={8} className="calendar-filter-col">
            <div className="calendar-filter-label">
              Floor
            </div>
            <Select
              style={{ width: '100%' }}
              value={selectedFloor}
              onChange={(val) => {
                setSelectedFloor(val);
                setSelectedLocationId('All');
              }}
              options={[
                { value: 'All', label: 'All Floors & Blocks' },
                { value: 'Ground', label: 'Ground Floor' },
                { value: 'First', label: 'First Floor' },
                { value: 'Second', label: 'Second Floor' },
                { value: 'Third', label: 'Third Floor' },
                { value: 'Blok B8', label: 'Blok B8' },
                { value: 'Blok C12', label: 'Blok C12' },
                { value: 'Blok L Perpustakaan', label: 'Blok L Perpustakaan' },
              ]}
            />
          </Col>

          <Col xs={12} sm={12} md={8} className="calendar-filter-col">
            <div className="calendar-filter-label">
              Facility
            </div>
            <Select
              style={{ width: '100%' }}
              value={selectedLocationId}
              onChange={setSelectedLocationId}
              showSearch
              filterOption={(input, opt) => (opt?.label ?? '').toLowerCase().includes(input.toLowerCase())}
              options={[
                { value: 'All', label: 'All Available Rooms' },
                ...activeLocations
                  .filter(l => selectedFloor === 'All' || l.floor === selectedFloor)
                  .map(loc => ({
                    value: String(loc.location_id),
                    label: `${loc.name} (${loc.code})`,
                  })),
              ]}
            />
          </Col>

          <Col xs={24} md={8} className="calendar-filter-count-col">
            <div className="calendar-filter-count">
              Showing <span className="calendar-filter-count__num">{filteredBookings.length}</span> active reservations
            </div>
          </Col>
        </Row>
      </Card>

      {/* Main Calendar & Day Schedule Grid */}
      <Row gutter={[24, 24]} className="calendar-main-row">
        <Col xs={24} lg={16}>
          <Card bordered={false} className="calendar-grid-card">
            <Calendar
              value={selectedDate}
              onChange={setSelectedDate}
              fullscreen={!isMobile}
              dateCellRender={isMobile ? undefined : dateCellRender}
              fullCellRender={isMobile ? mobileFullCellRender : undefined}
              className="weekday-only-calendar"
              mode="month"
              headerRender={({ value, onChange }) => (
                <div className="calendar-header-bar">
                  <div className="calendar-header-nav-mobile">
                    <button
                      type="button"
                      className="calendar-nav-arrow"
                      aria-label="Previous month"
                      onClick={() => onChange(value.subtract(1, 'month'))}
                    >
                      <LeftOutlined />
                    </button>
                    <button
                      type="button"
                      className="calendar-today-btn"
                      onClick={() => {
                        const today = dayjs();
                        onChange(today);
                        setSelectedDate(today);
                      }}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      className="calendar-nav-arrow"
                      aria-label="Next month"
                      onClick={() => onChange(value.add(1, 'month'))}
                    >
                      <RightOutlined />
                    </button>
                  </div>
                  <div className="calendar-header-selects">
                    <Select
                      size={isMobile ? 'small' : 'middle'}
                      value={value.year()}
                      onChange={year => onChange(value.year(year))}
                      options={Array.from({ length: 11 }, (_, i) => value.year() - 5 + i).map(year => ({ value: year, label: String(year) }))}
                    />
                    <Select
                      size={isMobile ? 'small' : 'middle'}
                      value={value.month()}
                      onChange={month => onChange(value.month(month))}
                      options={Array.from({ length: 12 }, (_, month) => ({ value: month, label: dayjs().month(month).format('MMM') }))}
                    />
                  </div>
                </div>
              )}
            />
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card
            className="calendar-schedule-card"
            title={
              <Space>
                <ClockCircleOutlined style={{ color: '#1E3A8A' }} />
                <span>Schedule · {selectedDate.format('DD/MM/YYYY')}</span>
              </Space>
            }
            bordered={false}
          >
            {selectedDateBookings.length === 0 ? (
              <Empty description="No classes or bookings scheduled for this date" />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {selectedDateBookings.map(b => {
                  const lecturerDisplay = b.lecturer_name || (b.user_role === 'lecturer' ? b.user_name : null);
                  const studentMatric = b.user_role === 'student' ? b.matric_or_staff_id : null;

                  return (
                    <div
                      key={b.booking_id}
                      className="calendar-agenda-item"
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <Text strong className="calendar-agenda-item__title">{b.location_name}</Text>
                        <StatusTag status={b.status} />
                      </div>
                      <div className="calendar-agenda-item__time">
                        {dayjs(b.start_time).format('HH:mm')} &rarr; {dayjs(b.end_time).format('HH:mm')}
                      </div>
                      <div className="calendar-agenda-item__purpose">
                        {b.purpose}
                      </div>

                      {canViewBookingIdentity && (
                        <div
                          style={{
                            marginTop: 8,
                            padding: '6px 10px',
                            borderRadius: 8,
                            background: '#EFF6FF',
                            border: '1px solid #DBEAFE',
                            fontSize: 11,
                            color: '#1E3A8A',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 3,
                          }}
                        >
                          {lecturerDisplay && (
                            <div>
                              <UserOutlined style={{ marginRight: 5, color: '#2563EB' }} />
                              <strong>Lecturer:</strong> {lecturerDisplay}
                            </div>
                          )}
                          {studentMatric && (
                            <div>
                              <IdcardOutlined style={{ marginRight: 5, color: '#059669' }} />
                              <strong>Student Matric No:</strong>{' '}
                              <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>{studentMatric}</span>
                              {b.user_name ? ` (${b.user_name})` : ''}
                            </div>
                          )}
                        </div>
                      )}

                      {b.course_id && (
                        <Tag style={{ marginTop: 8, fontSize: 11, background: '#ECEFF4', border: 'none', color: '#4B5565' }}>
                          {b.course_id}
                        </Tag>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </Col>
      </Row>

      <BookRoomModal
        isOpen={isBookModalOpen}
        initialLocation={modalInitialLocation}
        onClose={() => {
          setIsBookModalOpen(false);
          setModalInitialLocation(null);
        }}
        onBookingCreated={() => fetchData()}
      />
    </div>
  );
}
