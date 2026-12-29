import Table from '../../components/PortalTable';
import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Row, Col, Card, Statistic, Button, Empty, Popconfirm, Space, Typography, Tag, message } from 'antd';
import { PlusOutlined, LaptopOutlined, CheckOutlined, CloseOutlined, StopOutlined } from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import BookRoomModal from '../booking/BookRoomModal';
import WeeklyTimetable from '../../components/WeeklyTimetable';
import StatusTag from '../../components/StatusTag';
import { formatDateTime } from '../../utils/date';
import { isBookingActive, isLoanActive } from '../../utils/activity';
import useDelayedLoading from '../../hooks/useDelayedLoading';
import { SkeletonDashboard } from '../../components/ui/skeleton';
import './StudentDashboard.css';

const { Title, Text, Paragraph } = Typography;

export default function LecturerDashboard() {
  const { user } = useAuth();
  const [myBookings, setMyBookings] = useState([]);
  const [myUsageLogs, setMyUsageLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [selectedSlotForBooking, setSelectedSlotForBooking] = useState(null);
  const [loanRequests, setLoanRequests] = useState([]);
  const [myLoanRequests, setMyLoanRequests] = useState([]);
  const [loanActionId, setLoanActionId] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    fetchLecturerData();
    const timer = setInterval(() => { setNow(Date.now()); fetchLecturerData(true); }, 30000);
    return () => clearInterval(timer);
  }, []);

  async function fetchLecturerData(silent = false) {
    if (silent !== true) setLoading(true);
    try {
      const [res, loanRes, usageRes] = await Promise.all([
        fetch('/api/bookings', { credentials: 'include' }),
        fetch('/api/device-loans', { credentials: 'include' }),
        fetch('/api/lab-usage', { credentials: 'include' }),
      ]);
      const [data, loanData, usageData] = await Promise.all([
        res.json(),
        loanRes.json(),
        usageRes.json().catch(() => ({ success: false, logs: [] })),
      ]);
      if (data.success) {
        setMyBookings(
          data.bookings
            .filter((b) => b.user_id === user?.user_id)
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || a.booking_id - b.booking_id)
        );
      }
      if (loanData.success) {
        setMyLoanRequests(
          loanData.loans
            .filter((loan) => Number(loan.user_id) === Number(user?.user_id) && isLoanActive(loan))
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || a.loan_id - b.loan_id)
        );
        setLoanRequests(
          loanData.loans
            .filter(
              (loan) => loan.status === 'pending_lecturer' && Number(loan.lecturer_approver_id) === Number(user?.user_id)
            )
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || a.loan_id - b.loan_id)
        );
      }
      if (usageData.success) {
        setMyUsageLogs(
          (usageData.logs || [])
            .filter((log) => Number(log.user_id) === Number(user?.user_id))
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || a.booking_id - b.booking_id)
        );
      }
    } catch (err) {
      console.error(err);
      message.error('Failed to load reservations');
    } finally {
      setLoading(false);
    }
  }

  async function reviewLoan(loanId, action) {
    setLoanActionId(loanId);
    try {
      const res = await fetch(`/api/device-loans/${loanId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not review request');
      message.success(data.message);
      await fetchLecturerData();
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoanActionId(null);
    }
  }

  async function cancelMyLoan(loanId) {
    setLoanActionId(loanId);
    try {
      const res = await fetch(`/api/device-loans/${loanId}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not cancel request');
      message.success(data.message);
      await fetchLecturerData();
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoanActionId(null);
    }
  }

  const activeBookings = useMemo(
    () => myBookings.filter((b) => isBookingActive(b, now) && (b.status === 'approved' || b.status === 'pending')),
    [myBookings, now]
  );
  const recurringBookings = myBookings.filter((b) => Boolean(b.recurrence_group_id || b.recurring_group_id));
  const verifiedAttendanceCount = myUsageLogs.filter((l) => ['on_time', 'late'].includes(l.attendance_status)).length;

  if (loading && myBookings.length === 0 && myUsageLogs.length === 0) {
    return showSkeleton ? <div style={{ padding: 24 }}><SkeletonDashboard /></div> : <div className="fms-loading-reserved-space" aria-busy="true" />;
  }

  return (
    <div className="student-dashboard">
      <header className="student-dashboard-hero">
        <div className="student-dashboard-intro">
          <Title level={1} className="student-dashboard-title">Lecturer Overview</Title>
          <Paragraph className="student-dashboard-subtitle">
            Manage lab bookings, weekly timetable, and student equipment approvals
          </Paragraph>
          <div className="student-dashboard-meta">
            <span>{user?.name}</span>
            <span className="student-dashboard-id">Staff ID <span>{user?.matric_or_staff_id || '—'}</span></span>
            <span>Scan room QR to confirm lecture attendance</span>
          </div>
        </div>

        <Space className="student-dashboard-actions" wrap size="small">
          <Button
            className="student-dashboard-primary"
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setIsBookModalOpen(true)}
          >
            Book lab or room
          </Button>
          <Link to="/devices">
            <Button className="student-dashboard-secondary" icon={<LaptopOutlined />}>
              Borrow devices
            </Button>
          </Link>
          <Link className="student-dashboard-map-link" to="/map">
            Floor map <span aria-hidden="true">→</span>
          </Link>
        </Space>
      </header>

      <section aria-label="Lecturer activity summary">
        <Row gutter={[16, 16]}>
          <Col xs={12} sm={6}>
            <Card className="student-dashboard-stat-card" bordered={false}>
              <Statistic className="student-dashboard-stat" title="Active reservations" value={activeBookings.length} />
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card className="student-dashboard-stat-card" bordered={false}>
              <Statistic className="student-dashboard-stat" title="Recurring classes" value={recurringBookings.length} />
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card className="student-dashboard-stat-card" bordered={false}>
              <Statistic className="student-dashboard-stat" title="Total bookings" value={myBookings.length} />
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card className="student-dashboard-stat-card" bordered={false}>
              <Statistic className="student-dashboard-stat" title="QR verified sessions" value={verifiedAttendanceCount} />
            </Card>
          </Col>
        </Row>
      </section>

      <WeeklyTimetable
        bookings={myBookings}
        attendanceLogs={myUsageLogs}
        onBookSlot={(slot) => {
          setSelectedSlotForBooking(slot || null);
          setIsBookModalOpen(true);
        }}
        onRefresh={fetchLecturerData}
        lecturerName={user?.name}
      />

      {loanRequests.length > 0 && <Card
        title={
          <Space size={8}>
            <span className="student-dashboard-card-title">Device loans awaiting approval</span>
            <Text type="secondary" style={{ fontSize: 13, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
              {loanRequests.length}
            </Text>
          </Space>
        }
        bordered={false}
      >
        {/* Desktop Table (md and above) */}
        <div className="lecturer-table-desktop">
          <Table
            size="small"
            rowKey="loan_id"
            dataSource={loanRequests}
            scroll={{ x: 680 }}
            pagination={{ pageSize: 20, simple: true }}
            locale={{ emptyText: <Empty description="No device requests need your approval" /> }}
            columns={[
              { title: 'Student', dataIndex: 'borrower_name', key: 'borrower_name', width: 155, render: (name, row) => <div><Text strong>{name}</Text><div style={{ color: '#6B7487', fontSize: 12, whiteSpace: 'nowrap', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>{row.matric_or_staff_id}</div></div> },
              {
                title: 'Device & Accessories', dataIndex: 'device_name', key: 'device_name', width: 210,
                render: (name, row) => {
                  const selAcc = Array.isArray(row.selected_accessories) ? row.selected_accessories : [];
                  return <div><Text strong>{name}</Text>{selAcc.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>{selAcc.map((acc) => <Tag key={acc} style={{ margin: 0, fontSize: 11, lineHeight: '18px', padding: '0 6px', borderRadius: 6, background: '#ECEFF4', border: 'none', color: '#4B5565' }}>{acc}</Tag>)}</div>}</div>;
                },
              },
              { title: 'Return By', dataIndex: 'expected_return_time', key: 'expected_return_time', width: 135, sorter: (a, b) => new Date(a.expected_return_time) - new Date(b.expected_return_time), render: (val) => <span style={{ whiteSpace: 'nowrap', fontSize: 12, fontFamily: 'monospace' }}>{formatDateTime(val)}</span> },
              { title: 'Purpose', dataIndex: 'purpose', key: 'purpose', width: 140, ellipsis: true },
              { title: 'Review', key: 'review', width: 155, render: (_, row) => <Space size={6}><Button size="small" type="primary" loading={loanActionId === row.loan_id} onClick={() => reviewLoan(row.loan_id, 'lecturer_approve')}>Approve</Button><Button size="small" danger loading={loanActionId === row.loan_id} onClick={() => reviewLoan(row.loan_id, 'reject')}>Reject</Button></Space> },
            ]}
          />
        </div>

        {/* Mobile Stacked Card List (below md) */}
        <div className="lecturer-cards-mobile">
          <div className="lecturer-card-list">
            {loanRequests.map((row) => {
              const selAcc = Array.isArray(row.selected_accessories) ? row.selected_accessories : [];
              return (
                <div key={row.loan_id} className="lecturer-mobile-card">
                  <div className="lecturer-mobile-card__top">
                    <div className="lecturer-mobile-card__title-group">
                      <div className="lecturer-mobile-card__title">{row.borrower_name}</div>
                      <div className="lecturer-mobile-card__sub">{row.matric_or_staff_id || '—'}</div>
                    </div>
                  </div>

                  <div className="lecturer-mobile-card__meta-grid">
                    <div className="lecturer-mobile-card__meta-item">
                      <span className="lecturer-mobile-card__label">Device & Accessories</span>
                      <span className="lecturer-mobile-card__value">{row.device_name}</span>
                      {selAcc.length > 0 && (
                        <div className="lecturer-mobile-card__tags">
                          {selAcc.map((acc) => (
                            <Tag key={acc} style={{ fontSize: 11, lineHeight: '18px', padding: '0 6px', borderRadius: 6, background: '#ECEFF4', border: 'none', color: '#4B5565' }}>
                              {acc}
                            </Tag>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="lecturer-mobile-card__meta-item">
                      <span className="lecturer-mobile-card__label">Return By</span>
                      <span className="lecturer-mobile-card__value lecturer-mobile-card__value--mono">
                        {formatDateTime(row.expected_return_time)}
                      </span>
                    </div>
                  </div>

                  {row.purpose && (
                    <div className="lecturer-mobile-card__row">
                      <span className="lecturer-mobile-card__label">Purpose</span>
                      <span className="lecturer-mobile-card__value">{row.purpose}</span>
                    </div>
                  )}

                  <div className="lecturer-mobile-card__footer">
                    <span className="lecturer-mobile-card__label">Pending review</span>
                    <div className="lecturer-mobile-card__actions">
                      <Button
                        className="lecturer-mobile-card__icon-btn"
                        type="primary"
                        icon={<CheckOutlined />}
                        aria-label="Approve loan"
                        title="Approve loan"
                        loading={loanActionId === row.loan_id}
                        onClick={() => reviewLoan(row.loan_id, 'lecturer_approve')}
                      />
                      <Button
                        className="lecturer-mobile-card__icon-btn"
                        danger
                        icon={<CloseOutlined />}
                        aria-label="Reject loan"
                        title="Reject loan"
                        loading={loanActionId === row.loan_id}
                        onClick={() => reviewLoan(row.loan_id, 'reject')}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>}

      {myLoanRequests.length > 0 && <Card
        title={
          <Space size={8}>
            <span className="student-dashboard-card-title">My device loan requests</span>
            <Text type="secondary" style={{ fontSize: 13, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
              {myLoanRequests.length}
            </Text>
          </Space>
        }
        bordered={false}
      >
        {/* Desktop Table (md and above) */}
        <div className="lecturer-table-desktop">
          <Table
            size="small"
            rowKey="loan_id"
            dataSource={myLoanRequests}
            scroll={{ x: 600 }}
            pagination={{ pageSize: 20, simple: true }}
            columns={[
              { title: 'Device', dataIndex: 'device_name', key: 'device_name', render: (name, row) => <div><Text strong>{name}</Text>{row.selected_accessories?.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>{row.selected_accessories.map((item) => <Tag key={item} style={{ margin: 0, fontSize: 11, background: '#ECEFF4', border: 'none', color: '#4B5565' }}>{item}</Tag>)}</div>}</div> },
              { title: 'Return By', dataIndex: 'expected_return_time', key: 'expected_return_time', render: (value) => <span style={{ whiteSpace: 'nowrap', fontSize: 12, fontFamily: 'monospace' }}>{formatDateTime(value)}</span> },
              { title: 'Status', dataIndex: 'status', key: 'status', render: (status) => <StatusTag status={status} /> },
              { title: 'Purpose', dataIndex: 'purpose', key: 'purpose', ellipsis: true },
              ...(myLoanRequests.some((loan) => ['pending', 'pending_lecturer', 'pending_technician'].includes(loan.status)) ? [
                { title: 'Action', key: 'action', render: (_, row) => ['pending', 'pending_lecturer', 'pending_technician'].includes(row.status) && <Popconfirm title="Cancel device loan request?" description="The request will be withdrawn from approval." onConfirm={() => cancelMyLoan(row.loan_id)} okText="Cancel request" cancelText="Keep request" okButtonProps={{ danger: true }}><Button size="small" danger loading={loanActionId === row.loan_id}>Cancel</Button></Popconfirm> },
              ] : []),
            ]}
          />
        </div>

        {/* Mobile Stacked Card List (below md) */}
        <div className="lecturer-cards-mobile">
          <div className="lecturer-card-list">
            {myLoanRequests.map((row) => {
              const canCancel = ['pending', 'pending_lecturer', 'pending_technician'].includes(row.status);
              return (
                <div key={row.loan_id} className="lecturer-mobile-card">
                  <div className="lecturer-mobile-card__top">
                    <div className="lecturer-mobile-card__title-group">
                      <div className="lecturer-mobile-card__title">{row.device_name}</div>
                      {row.selected_accessories?.length > 0 && (
                        <div className="lecturer-mobile-card__tags">
                          {row.selected_accessories.map((item) => (
                            <Tag key={item} style={{ fontSize: 11, background: '#ECEFF4', border: 'none', color: '#4B5565' }}>
                              {item}
                            </Tag>
                          ))}
                        </div>
                      )}
                    </div>
                    <StatusTag status={row.status} />
                  </div>

                  <div className="lecturer-mobile-card__meta-grid">
                    <div className="lecturer-mobile-card__meta-item">
                      <span className="lecturer-mobile-card__label">Return By</span>
                      <span className="lecturer-mobile-card__value lecturer-mobile-card__value--mono">
                        {formatDateTime(row.expected_return_time)}
                      </span>
                    </div>

                    {row.purpose && (
                      <div className="lecturer-mobile-card__meta-item">
                        <span className="lecturer-mobile-card__label">Purpose</span>
                        <span className="lecturer-mobile-card__value">{row.purpose}</span>
                      </div>
                    )}
                  </div>

                  {canCancel && (
                    <div className="lecturer-mobile-card__footer">
                      <span className="lecturer-mobile-card__label">Awaiting approval</span>
                      <div className="lecturer-mobile-card__actions">
                        <Popconfirm
                          title="Cancel device loan request?"
                          description="The request will be withdrawn from approval."
                          onConfirm={() => cancelMyLoan(row.loan_id)}
                          okText="Cancel request"
                          cancelText="Keep request"
                          okButtonProps={{ danger: true }}
                        >
                          <Button
                            className="lecturer-mobile-card__icon-btn"
                            danger
                            icon={<StopOutlined />}
                            aria-label="Cancel request"
                            title="Cancel request"
                            loading={loanActionId === row.loan_id}
                          />
                        </Popconfirm>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </Card>}

      <BookRoomModal
        isOpen={isBookModalOpen}
        initialSlot={selectedSlotForBooking}
        onClose={() => {
          setIsBookModalOpen(false);
          setSelectedSlotForBooking(null);
        }}
        onBookingCreated={() => {
          fetchLecturerData();
          setSelectedSlotForBooking(null);
        }}
      />
    </div>
  );
}
