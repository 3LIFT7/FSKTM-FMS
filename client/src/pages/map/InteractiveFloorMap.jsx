import React, { useState, useEffect, useMemo } from 'react';
import { Card, Segmented, DatePicker, Select, Button, Space, Typography, Tag, Row, Col, Alert, Tooltip, Grid, Popover } from 'antd';
import {
  CompassOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  PlusOutlined,
  ToolOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  BankOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { FLOOR_PLANS } from './floorData';
import RoomDetailModal from './RoomDetailModal';
import BookRoomModal from '../booking/BookRoomModal';
import StatusTag from '../../components/StatusTag';
import PageHeader from '../../components/PageHeader';
import TimeWheelPicker from '../../components/TimeWheelPicker';
import { DATE_FORMAT, TIME_FORMAT } from '../../utils/date';
import useDelayedLoading from '../../hooks/useDelayedLoading';
import { Skeleton, SkeletonImage, SkeletonPageHeader } from '../../components/ui/skeleton';

const { Text } = Typography;
const { useBreakpoint } = Grid;

const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function formatMapTime(value) {
  if (!TIME_24H_REGEX.test(value || '')) return '08:00 AM';
  const [hours, minutes] = value.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
}

function MapTimeWheelField({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const validValue = TIME_24H_REGEX.test(value || '') ? value : '08:00';

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="bottomRight"
      overlayClassName="qr-time-picker-popover"
      content={
        <div className="qr-time-picker-panel">
          <div className="qr-time-picker-panel__header">
            <span className="qr-time-picker-panel__preview">{formatMapTime(validValue)}</span>
            <Button type="primary" size="small" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
          <TimeWheelPicker
            id="map-availability-time-wheel"
            value={validValue}
            onChange={(next) => {
              if (TIME_24H_REGEX.test(next || '')) onChange?.(next);
            }}
          />
        </div>
      }
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Select availability check time"
        className={`qr-time-field-trigger map-time-trigger${open ? ' is-open' : ''}`}
      >
        <span className="qr-time-field-trigger__text">{formatMapTime(validValue)}</span>
        <ClockCircleOutlined className="qr-time-field-trigger__icon" />
      </button>
    </Popover>
  );
}

export default function InteractiveFloorMap({ onBookRoom }) {
  const screens = useBreakpoint();
  const isPhone = screens.md === false;
  const [currentFloor, setCurrentFloor] = useState('Ground');
  const [lastFsktmFloor, setLastFsktmFloor] = useState('Ground');
  const [locations, setLocations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [selectedLocationId, setSelectedLocationId] = useState(null);

  // Time-slot availability filter (custom date and time string HH:mm)
  const [customDate, setCustomDate] = useState(dayjs());
  const [customTimeStr, setCustomTimeStr] = useState(
    () => {
      const now = dayjs();
      const h = now.hour();
      const m = now.minute() < 30 ? '00' : '30';
      const hClamped = Math.max(8, Math.min(h, 20));
      return `${String(hClamped).padStart(2, '0')}:${m}`;
    }
  );

  // Booking modal state
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [bookingModalLocation, setBookingModalLocation] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const [locRes, bookRes] = await Promise.all([
        fetch('/api/locations'),
        fetch('/api/bookings'),
      ]);
      const locData = await locRes.json();
      const bookData = await bookRes.json();
      if (locData.success) setLocations(locData.locations);
      if (bookData.success) setBookings(bookData.bookings);
    } catch (err) {
      console.error('Error fetching map data:', err);
    } finally {
      setLoading(false);
    }
  }

  // Lookup map by room code & name (supports floor prefix matching to avoid collisions)
  const locationLookup = useMemo(() => {
    const map = {};
    locations.forEach(loc => {
      map[`${loc.floor}_${loc.code}`.toUpperCase()] = loc;
      map[`${loc.floor}_${loc.name}`.toUpperCase()] = loc;
      if (!map[loc.code.toUpperCase()]) map[loc.code.toUpperCase()] = loc;
      if (!map[loc.name.toUpperCase()]) map[loc.name.toUpperCase()] = loc;
    });
    return map;
  }, [locations]);

  // Target timestamp to evaluate availability against
  const targetCheckTime = useMemo(() => {
    if (!customDate || !customTimeStr) return new Date();
    const dateStr = customDate.format('YYYY-MM-DD');
    return new Date(`${dateStr}T${customTimeStr}:00`);
  }, [customDate, customTimeStr]);

  // Active bookings at check time
  const activeBookingsAtTime = useMemo(() => {
    const map = {};
    bookings
      .filter(b => b.status === 'approved' || b.status === 'pending')
      .forEach(b => {
        const bStart = new Date(b.start_time);
        const bEnd = new Date(b.end_time);
        if (bStart <= targetCheckTime && bEnd >= targetCheckTime) {
          map[b.location_id] = b;
        }
      });
    return map;
  }, [bookings, targetCheckTime]);

  const floorPlan = FLOOR_PLANS[currentFloor] || FLOOR_PLANS.Ground;
  const isFsktmFloor = ['Ground', 'First', 'Second', 'Third'].includes(currentFloor);
  const selectedBuilding = isFsktmFloor ? 'FSKTM' : currentFloor;

  // Render individual architectural room box
  const renderRoomBox = (roomDef, extraClass = '') => {
    const floorKey = currentFloor === 'Library' ? 'BLOK L PERPUSTAKAAN' : currentFloor;
    const backendLoc =
      locationLookup[`${currentFloor}_${roomDef.code}`.toUpperCase()] ||
      locationLookup[`${currentFloor}_${roomDef.name}`.toUpperCase()] ||
      locationLookup[`${floorKey}_${roomDef.code}`.toUpperCase()] ||
      locationLookup[`${floorKey}_${roomDef.name}`.toUpperCase()] ||
      locationLookup[roomDef.code.toUpperCase()] ||
      locationLookup[roomDef.name.toUpperCase()];
    const isMaintenance = backendLoc?.status === 'maintenance';
    const activeBooking = backendLoc ? activeBookingsAtTime[backendLoc.location_id] : null;
    const roomBookings = backendLoc ? bookings
      .filter(b => Number(b.location_id) === Number(backendLoc.location_id) && b.status === 'approved' && new Date(b.end_time) >= new Date())
      .sort((a, b) => new Date(a.start_time) - new Date(b.start_time))
      .slice(0, 4) : [];
    const isBooked = Boolean(activeBooking);
    const isPending = activeBooking?.status === 'pending';

    let statusClass = 'is-available';
    let status = 'Available';

    if (isMaintenance) {
      statusClass = 'is-maintenance';
      status = 'Maintenance';
    } else if (isBooked) {
      if (isPending) {
        statusClass = 'is-pending';
        status = 'In Progress';
      } else {
        statusClass = 'is-booked';
        status = 'Booked';
      }
    }

    const hoverDetails = (
      <div className="map-room-popover" style={{ width: 250 }}>
        <div className="map-room-popover__title">{roomDef.name}</div>
        <div className="map-room-popover__meta">
          {roomDef.code} · {backendLoc?.capacity || roomDef.capacity || 30} seats
        </div>
        <div className="map-room-popover__heading">Upcoming bookings</div>
        {roomBookings.length ? roomBookings.map(booking => (
          <div key={booking.booking_id} className="map-room-popover__item">
            <div style={{ fontWeight: 600 }}>{dayjs(booking.start_time).format('ddd, D MMM')}</div>
            <div className="map-room-popover__item-time">{dayjs(booking.start_time).format('HH:mm')}–{dayjs(booking.end_time).format('HH:mm')} · Approved</div>
          </div>
        )) : <div className="map-room-popover__empty">No upcoming bookings</div>}
      </div>
    );

    return (
      <Popover content={hoverDetails} title={null} trigger={isPhone ? [] : 'hover'} placement="top" mouseEnterDelay={0.25}>
      <div
        key={roomDef.code}
        onClick={() => {
          if (backendLoc) {
            setSelectedLocationId(backendLoc.location_id);
          }
        }}
        className={`student-map-room ${statusClass} ${backendLoc ? 'is-clickable' : ''} ${extraClass}`}
      >
        <div className="student-map-room__body">
          <div className="student-map-room__head">
            <span className="student-map-room__code">
              {roomDef.code}
            </span>
            <span className="student-map-room__status-desktop">
              <StatusTag status={status} />
            </span>
          </div>

          <div className="student-map-room__name">
            {roomDef.name}
          </div>

          {activeBooking && (
            <div className="student-map-room__booking">
              {activeBooking.purpose?.slice(0, 24)}...
            </div>
          )}

          {roomDef.pic && (
            <div className="student-map-room__pic">
              <span className="student-map-room__pic-label">PIC</span>
              <span className="student-map-room__pic-name">{roomDef.pic}</span>
            </div>
          )}

          <div className="student-map-room__seats-mobile">
            {backendLoc?.capacity || roomDef.capacity || 30} seats
          </div>
        </div>

        <div className="student-map-room__mobile-right">
          <StatusTag status={status} />
          {backendLoc && (
            <span className="student-map-room__details-link">
              Details &rarr;
            </span>
          )}
        </div>

        <div className="student-map-room__footer">
          <span>{backendLoc?.capacity || roomDef.capacity || 30} seats</span>
          {backendLoc && (
            <span className="student-map-room__details-link">
              Details &rarr;
            </span>
          )}
        </div>
      </div>
      </Popover>
    );
  };

  if (loading && showSkeleton) {
    return <div className="fms-skeleton-map-page" aria-busy="true" aria-label="Loading floor map"><SkeletonPageHeader /><div className="fms-skeleton-dashboard-panels"><div className="fms-skeleton-card"><Skeleton className="fms-skeleton-title" /><SkeletonImage style={{ minHeight: 380 }} /></div><div className="fms-skeleton-card"><Skeleton className="fms-skeleton-title" /><Skeleton style={{ height: 36, marginBottom: 12 }} /><SkeletonImage style={{ minHeight: 250 }} /><Skeleton style={{ width: '86%', height: 12, marginTop: 12 }} /></div></div></div>;
  }
  if (loading) return <div className="fms-loading-reserved-space" aria-busy="true" />;

  return (
    <div className="student-portal-page student-portal-map">
      <PageHeader
        title="Floor Map & Facility Availability"
        subtitle="Architectural map of FSKTM with live room availability and maintenance status"
      />

      {/* Control Panel: Building & Time Switcher */}
      <Card bordered={false} className="map-control-card">
        <Row gutter={[16, 16]} align="middle" justify="space-between" className="map-control-row">
          <Col xs={24} xl={16} lg={15} className="map-control-col">
            {/* Select Building */}
            <div>
              <div className="map-filter-label">
                Building
              </div>
              <div className="map-segmented-scroll">
                <Segmented
                  size={isPhone ? 'small' : 'middle'}
                  value={selectedBuilding}
                  onChange={(val) => {
                    if (val === 'FSKTM') {
                      setCurrentFloor(lastFsktmFloor || 'Ground');
                    } else {
                      setCurrentFloor(val);
                    }
                  }}
                  options={[
                    { label: 'FSKTM', value: 'FSKTM' },
                    { label: 'Blok B8', value: 'Blok B8' },
                    { label: 'Blok C12', value: 'Blok C12' },
                    { label: 'Library', value: 'Library' },
                  ]}
                />
              </div>
            </div>

            {/* Floor Selection (when FSKTM building is selected) */}
            {isFsktmFloor && (
              <div className="map-floor-group">
                <div className="map-filter-label">
                  Floor level
                </div>
                <div className="map-segmented-scroll">
                  <Segmented
                    size={isPhone ? 'small' : 'middle'}
                    value={currentFloor}
                    onChange={(val) => {
                      setCurrentFloor(val);
                      setLastFsktmFloor(val);
                    }}
                    options={[
                      { label: 'Ground Floor', value: 'Ground' },
                      { label: 'First Floor', value: 'First' },
                      { label: 'Second Floor', value: 'Second' },
                      { label: 'Third Floor', value: 'Third' },
                    ]}
                  />
                </div>
              </div>
            )}
          </Col>

          <Col xs={24} xl={7} lg={8} className="map-control-col">
            <div className="map-filter-label">
              Check availability at
            </div>
            <div className="map-datetime-grid">
              <DatePicker
                value={customDate}
                onChange={(val) => setCustomDate(val || dayjs())}
                format={DATE_FORMAT}
                allowClear={false}
                className="map-date-picker"
              />
              <MapTimeWheelField
                value={customTimeStr}
                onChange={(val) => setCustomTimeStr(val)}
              />
            </div>
          </Col>
        </Row>
      </Card>

      {/* Status Legend */}
      <div className="map-status-legend">
        <Text strong className="map-status-legend__title">Status Legend:</Text>
        <div className="map-status-legend__items">
          <div className="map-status-legend__item">
            <span className="map-legend-dot is-available" />
            <Text className="map-status-legend__text">Available</Text>
          </div>
          <div className="map-status-legend__item">
            <span className="map-legend-dot is-booked" />
            <Text className="map-status-legend__text">Booked / In Session</Text>
          </div>
          <div className="map-status-legend__item">
            <span className="map-legend-dot is-maintenance" />
            <Text className="map-status-legend__text">Under Maintenance</Text>
          </div>
        </div>
      </div>

      {/* Main Architectural Floor Plan Visualizer */}
      <Card
        className="map-visualizer-card"
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <Space>
              <CompassOutlined style={{ color: '#1E3A8A' }} />
              <span className="map-visualizer-title">
                {isFsktmFloor ? `FSKTM ${floorPlan.name.toUpperCase()} MAP` : `${floorPlan.name.toUpperCase()} MAP`}
              </span>
            </Space>
            <Tag color="blue" style={{ margin: 0 }}>{floorPlan.label}</Tag>
          </div>
        }
        bordered={false}
        style={{ borderRadius: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
      >
        {/* If building is a single unit (Blok B8, Blok C12, Library) */}
        {floorPlan.isSingleUnit ? (
          <div className="student-map-single-unit">
            <div className="map-wing-header is-single">
              <Text strong className="map-wing-title is-single">
                {floorPlan.facilityTitle || `${floorPlan.name} Facilities`}
              </Text>
              <Tag color="blue" className="map-wing-badge">
                {floorPlan.facilityTag || 'Single Unit Facility'}
              </Tag>
            </div>

            <div className="map-single-unit-grid">
              {floorPlan.allRooms.map((room) => renderRoomBox(room))}
            </div>

            <div className="map-wing-landmarks is-single">
              <span>Restrooms & Facilities Access</span>
              <span>Main Entrance & Circulation</span>
            </div>
          </div>
        ) : (
          <Row gutter={[16, 16]} align="stretch" className="map-wings-row">
            {/* ================= WEST WING ================= */}
            {currentFloor !== 'Ground' && floorPlan.westWing && (
              <Col xs={24} lg={10} className="map-wing-col">
                <div className="student-map-wing is-west">
                  <div>
                    <div className="map-wing-header is-west">
                      <Text strong className="map-wing-title is-west">
                        {floorPlan.westWing.title || 'West Wing (Tutorial Rooms & Labs)'}
                      </Text>
                      <Tag color="gold" className="map-wing-badge">{floorPlan.westWing.tag || 'Wing A'}</Tag>
                    </div>

                    {/* West Wing Top Row */}
                    <div className={`map-wing-rooms-grid${floorPlan.westWing.rowTop.length > 2 ? ' is-two-col' : ' is-one-col'}`} style={{ marginBottom: 12 }}>
                      {floorPlan.westWing.rowTop.map(room => renderRoomBox(room))}
                    </div>

                    {/* Corridor Line */}
                    {floorPlan.westWing.rowBottom.length > 0 && (
                      <div className="map-corridor-divider is-west">
                        <span className="map-corridor-pill is-west">
                          West Corridor
                        </span>
                      </div>
                    )}

                    {/* West Wing Bottom Row */}
                    {floorPlan.westWing.rowBottom.length > 0 && (
                      <div className="map-wing-rooms-grid is-auto">
                        {floorPlan.westWing.rowBottom.map(room => renderRoomBox(room))}
                      </div>
                    )}
                  </div>

                  <div className="map-wing-landmarks is-west">
                    <span>Restrooms & Water Station</span>
                    <span>Staircase A</span>
                  </div>
                </div>
              </Col>
            )}

            {/* ================= CENTRAL CORE (Elevator Lobby & Offices) - FSKTM floors ================= */}
            <Col xs={24} lg={currentFloor === 'Ground' ? 8 : 4} className="map-wing-col">
              <div className="student-map-core">
                <div className="map-core-inner">
                  <div className="map-core-eyebrow">
                    CENTRAL CORE
                  </div>

                  {/* Lift Box */}
                  <div className="map-lift-card">
                    <div className="student-map-elevator">
                      LIFT
                    </div>
                    <Text strong className="map-lift-title">
                      ELEVATOR LOBBY
                    </Text>
                    <Text type="secondary" className="map-lift-sub">
                      Core Lifts 1 & 2
                    </Text>
                  </div>

                  <div className="map-core-connector" />

                  {/* Office Suite area */}
                  <div className="map-office-card">
                    <BankOutlined className="map-office-icon" />
                    <div className="map-office-title">
                      Administrative Offices
                    </div>
                    <div className="map-office-sub">
                      Dean's Office & Academic Suites
                    </div>
                  </div>
                </div>

                {currentFloor === 'Ground' && (
                  <div className="map-kiosk-pill">
                    <EnvironmentOutlined style={{ marginRight: 4 }} /> Kiosk Terminal
                  </div>
                )}

                <div className="map-core-spine-label">
                  Central Spine
                </div>
              </div>
            </Col>

            {/* ================= EAST WING (Dual Row Labs / Main Facilities) ================= */}
            <Col xs={24} lg={currentFloor === 'Ground' ? 16 : 10} className="map-wing-col">
              <div className="student-map-wing is-east">
                <div>
                  <div className="map-wing-header is-east">
                    <Text strong className="map-wing-title is-east">
                      {floorPlan.eastWing.title || 'East Wing (Specialized Computer Labs)'}
                    </Text>
                    <Tag color="cyan" className="map-wing-badge">{floorPlan.eastWing.tag || 'Wing B'}</Tag>
                  </div>

                  {/* East Wing Top Row */}
                  {floorPlan.eastWing.rowTop.length > 0 && (
                    <div style={{ marginBottom: 6 }}>
                      <Text type="secondary" className="map-row-label">
                        {floorPlan.eastWing.rowBottom.length > 0 ? 'North Row' : 'Facility Area'}
                      </Text>
                      <div className="map-wing-rooms-grid is-east">
                        {floorPlan.eastWing.rowTop.map(room => renderRoomBox(room))}
                      </div>
                    </div>
                  )}

                  {/* Main Hallway Corridor */}
                  {floorPlan.eastWing.rowBottom.length > 0 && (
                    <div className="map-corridor-divider is-east">
                      <span className="map-corridor-pill is-east">
                        Corridor
                      </span>
                    </div>
                  )}

                  {/* East Wing Bottom Row */}
                  {floorPlan.eastWing.rowBottom.length > 0 && (
                    <div>
                      <Text type="secondary" className="map-row-label">
                        South Row
                      </Text>
                      <div className="map-wing-rooms-grid is-east">
                        {floorPlan.eastWing.rowBottom.map(room => renderRoomBox(room))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="map-wing-landmarks is-east">
                  <span>Surau (Musalla)</span>
                  <span>Restrooms & Staircase B</span>
                </div>
              </div>
            </Col>
          </Row>
        )}
      </Card>

      {/* Room Detail Drawer (Section 6: Floor map side panel) */}
      <RoomDetailModal
        locationId={selectedLocationId}
        onClose={() => setSelectedLocationId(null)}
        onBookClick={(loc) => {
          setSelectedLocationId(null);
          setBookingModalLocation(loc);
          setIsBookModalOpen(true);
          if (onBookRoom) onBookRoom(loc);
        }}
        onStatusChanged={() => fetchData()}
        onRoomUpdated={() => fetchData()}
      />

      {/* Booking Modal */}
      <BookRoomModal
        isOpen={isBookModalOpen}
        initialLocation={bookingModalLocation}
        onClose={() => {
          setIsBookModalOpen(false);
          setBookingModalLocation(null);
        }}
        onBookingCreated={() => fetchData()}
      />
    </div>
  );
}
