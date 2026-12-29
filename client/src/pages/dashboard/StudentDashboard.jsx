import Table from '../../components/PortalTable';
import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Row, Col, Card, Statistic, Button, Popconfirm, Empty, Space, Typography, Tag, message, List } from 'antd';
import { LaptopOutlined, PlusOutlined, StopOutlined } from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import BookRoomModal from '../booking/BookRoomModal';
import StatusTag from '../../components/StatusTag';
import { formatDateTime } from '../../utils/date';
import { isBookingActive, isLoanActive } from '../../utils/activity';
import useDelayedLoading from '../../hooks/useDelayedLoading';
import { SkeletonDashboard, skeletonTableLoading } from '../../components/ui/skeleton';
import './StudentDashboard.css';

const { Title, Text, Paragraph } = Typography;
const RATING_DESC = ['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

export default function StudentDashboard() {
  const { user } = useAuth();
  const [allBookings, setAllBookings] = useState([]);
  const [allLoans, setAllLoans] = useState([]);
  const [myReports, setMyReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [loanActionId, setLoanActionId] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    fetchStudentData();
    const timer = setInterval(() => { setNow(Date.now()); fetchStudentData(true); }, 30000);
    return () => clearInterval(timer);
  }, []);

  async function fetchStudentData(silent = false) {
    if (silent !== true) setLoading(true);
    try {
      const [bookRes, loanRes, repRes] = await Promise.all([
        fetch('/api/bookings'),
        fetch('/api/device-loans'),
        fetch('/api/issues'),
      ]);
      const bookData = await bookRes.json();
      const loanData = await loanRes.json();
      const repData = await repRes.json();

      if (bookData.success) {
        setAllBookings(
          bookData.bookings
            .filter(b => b.user_id === user?.user_id)
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || a.booking_id - b.booking_id)
        );
      }
      if (loanData.success) {
        setAllLoans(
          [...loanData.loans].sort(
            (a, b) => new Date(a.created_at) - new Date(b.created_at) || a.loan_id - b.loan_id
          )
        );
      }
      if (repData.success) {
        setMyReports(
          [...repData.reports].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        );
      }
    } catch (err) {
      console.error(err);
      message.error('Failed to refresh dashboard data');
    } finally {
      setLoading(false);
    }
  }

  async function cancelBooking(id) {
    try {
      const res = await fetch(`/api/bookings/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        message.success('Booking cancelled successfully');
        fetchStudentData();
      } else {
        const data = await res.json();
        message.error(data.error || 'Failed to cancel booking');
      }
    } catch (err) {
      message.error(err.message);
    }
  }

  async function cancelLoanRequest(id) {
    setLoanActionId(id);
    try {
      const res = await fetch(`/api/device-loans/${id}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to cancel device loan request');
      message.success(data.message);
      await fetchStudentData();
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoanActionId(null);
    }
  }

  const myBookings = useMemo(
    () => allBookings.filter((b) => isBookingActive(b, now)),
    [allBookings, now]
  );
  const myLoans = useMemo(
    () => allLoans.filter((l) => isLoanActive(l)),
    [allLoans]
  );

  const activeBookingsCount = myBookings.filter(b => b.status === 'approved' || b.status === 'pending').length;
  const activeLoansCount = myLoans.filter(l => l.status === 'approved' || l.status === 'checked_out').length;
  const openReportsCount = myReports.filter(r => r.status === 'open' || r.status === 'in_progress').length;

  const bookingColumns = [
    {
      title: 'Facility',
      dataIndex: 'location_name',
      key: 'location_name',
      width: '22%',
      render: (text, record) => (
        <div>
          <Text strong>{text}</Text>
          <div style={{ fontSize: 12, color: '#64748B' }}>{record.location_code}</div>
        </div>
      ),
    },
    {
      title: 'Purpose',
      dataIndex: 'purpose',
      key: 'purpose',
      ellipsis: true,
      width: '18%',
      responsive: ['lg'],
    },
    {
      title: 'Time Window',
      key: 'time',
      width: myLoans.some((loan) => ['pending', 'pending_lecturer', 'pending_technician'].includes(loan.status)) ? '28%' : '33%',
      sorter: (a, b) => new Date(a.start_time) - new Date(b.start_time),
      render: (_, record) => (
        <span style={{ fontSize: 12, fontFamily: 'monospace', overflowWrap: 'anywhere' }}>
          {formatDateTime(record.start_time)} &rarr; {formatDateTime(record.end_time)}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: '16%',
      render: (status) => <StatusTag status={status} />,
    },
    ...(myBookings.some((booking) => !['rejected', 'cancelled'].includes(booking.status)) ? [{
      title: 'Action',
      key: 'action',
      width: '14%',
      render: (_, record) => {
        if (record.status === 'rejected' || record.status === 'cancelled') return null;
        return (
          <Popconfirm
            title="Cancel Reservation"
            description="Are you sure you want to cancel this booking?"
            onConfirm={() => cancelBooking(record.booking_id)}
            okText="Yes, Cancel"
            cancelText="No"
            okButtonProps={{ danger: true }}
          >
            <Button size="small" danger type="link">
              Cancel
            </Button>
          </Popconfirm>
        );
      },
    }] : []),
  ];

  const loanColumns = [
    {
      title: 'Device',
      dataIndex: 'device_name',
      key: 'device_name',
      width: '30%',
      render: (text, record) => {
        const selAcc = Array.isArray(record.selected_accessories) ? record.selected_accessories : [];
        return (
          <div>
            <Text strong>{text}</Text>
            <div style={{ fontSize: 11, color: '#94A3B8', fontFamily: 'monospace' }}>
              SN: {record.serial_number}
            </div>
            {selAcc.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                {selAcc.map((acc) => (
                  <Tag key={acc} style={{ margin: 0, fontSize: 11, lineHeight: '18px', padding: '0 6px', borderRadius: 6, background: '#ECEFF4', border: 'none', color: '#4B5565' }}>
                    {acc}
                  </Tag>
                ))}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Return Deadline',
      dataIndex: 'expected_return_time',
      key: 'expected_return_time',
      width: myLoans.some((loan) => ['pending', 'pending_lecturer', 'pending_technician'].includes(loan.status)) ? '19%' : '22%',
      sorter: (a, b) => new Date(a.expected_return_time) - new Date(b.expected_return_time),
      render: (time, record) => (
        <Space direction="vertical" size={2}>
          <span style={{ fontSize: 12, overflowWrap: 'anywhere' }}>{formatDateTime(time)}</span>
          {record.is_overdue && <Tag color="error">Overdue</Tag>}
        </Space>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: myLoans.some((loan) => ['pending', 'pending_lecturer', 'pending_technician'].includes(loan.status)) ? '21%' : '25%',
      render: (status) => <StatusTag status={status} />,
    },
    {
      title: 'Pickup Location',
      dataIndex: 'pickup_location',
      key: 'pickup_location',
      width: myLoans.some((loan) => ['pending', 'pending_lecturer', 'pending_technician'].includes(loan.status)) ? '18%' : '20%',
      responsive: ['xl'],
      render: (location) => (
        <Text type="secondary" style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
          {location || 'Pending technician approval'}
        </Text>
      ),
    },
    ...(myLoans.some((loan) => ['pending', 'pending_lecturer', 'pending_technician'].includes(loan.status)) ? [{
      title: 'Action',
      key: 'action',
      width: '14%',
      render: (_, record) => ['pending', 'pending_lecturer', 'pending_technician'].includes(record.status) && (
        <Popconfirm
          title="Cancel device loan request?"
          description="The request will be withdrawn from approval."
          onConfirm={() => cancelLoanRequest(record.loan_id)}
          okText="Cancel request"
          cancelText="Keep request"
          okButtonProps={{ danger: true }}
        >
          <Button size="small" danger loading={loanActionId === record.loan_id}>Cancel</Button>
        </Popconfirm>
      ),
    }] : []),
  ];

  if (loading && allBookings.length === 0 && allLoans.length === 0 && myReports.length === 0) {
    return showSkeleton ? <div style={{ padding: 24 }}><SkeletonDashboard /></div> : <div className="fms-loading-reserved-space" aria-busy="true" />;
  }

  return (
    <div className="student-dashboard">
      <header className="student-dashboard-hero">
        <div className="student-dashboard-intro">
          <Title level={1} className="student-dashboard-title">Student Overview</Title>
          <Paragraph className="student-dashboard-subtitle">
            Manage room reservations, equipment loans, and facility reports
          </Paragraph>
          <div className="student-dashboard-meta">
            <div className="student-dashboard-meta-info">
              <span>{user?.name}</span>
              <span className="student-dashboard-id">Matric ID <span>{user?.matric_or_staff_id || '—'}</span></span>
            </div>
            <Link className="student-dashboard-map-link student-dashboard-map-link--mobile" to="/map">
              Floor map <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>

        <Space className="student-dashboard-actions" wrap size="small">
          <Button className="student-dashboard-primary" type="primary" icon={<PlusOutlined />} onClick={() => setIsBookModalOpen(true)}>
            Request a room
          </Button>
          <Link to="/devices">
            <Button className="student-dashboard-secondary" icon={<LaptopOutlined />}>Browse devices</Button>
          </Link>
          <Link className="student-dashboard-map-link student-dashboard-map-link--desktop" to="/map">Floor map <span aria-hidden="true">→</span></Link>
        </Space>
      </header>

      <section aria-label="Activity summary">
        <div className="student-dashboard-stats-grid">
          <Card className="student-dashboard-stat-card" bordered={false}>
            <Statistic className="student-dashboard-stat" title="Active reservations" value={activeBookingsCount} />
          </Card>
          <Card className="student-dashboard-stat-card" bordered={false}>
            <Statistic className="student-dashboard-stat" title="Equipment loans" value={activeLoansCount} />
          </Card>
          <Card className="student-dashboard-stat-card" bordered={false}>
            <Statistic className="student-dashboard-stat" title="Open reports" value={openReportsCount} />
          </Card>
        </div>
      </section>

      {/* Two Column Layout: Reservations & Equipment Loans */}
      <Row gutter={[16, 16]} className="dashboard-records-row">
        <Col xs={24} className="dashboard-record-column">
          <Card
            title={<span className="student-dashboard-card-title">My reservations</span>}
            extra={<Link to="/my-activity">View all <span aria-hidden="true">→</span></Link>}
            bordered={false}
            className="student-dashboard-record-card"
          >
            <div className="lecturer-table-desktop">
              <Table
                dataSource={myBookings}
                columns={bookingColumns}
                rowKey="booking_id"
                className="dashboard-compact-table student-loan-table"
                loading={skeletonTableLoading(showSkeleton, 4, 5)}
                pagination={{ pageSize: 20, simple: true }}
                locale={{ emptyText: <Empty description="No room reservations scheduled" /> }}
                size="small"
                tableLayout="fixed"
              />
            </div>
            <div className="lecturer-cards-mobile">
              {myBookings.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No room reservations scheduled" />
              ) : (
                <List
                  dataSource={myBookings}
                  loading={false}
                  pagination={myBookings.length > 20 ? { pageSize: 20, size: 'small', hideOnSinglePage: true } : false}
                  renderItem={(booking) => (
                    <article className="lecturer-mobile-card" key={booking.booking_id}>
                      <div className="lecturer-mobile-card__top">
                        <div className="lecturer-mobile-card__title-group">
                          <div className="lecturer-mobile-card__title-line">
                            <Tag style={{ margin: 0, fontSize: 10.5, borderRadius: 5, lineHeight: '18px', padding: '0 6px' }}>
                              {booking.location_code}
                            </Tag>
                            <span className="lecturer-mobile-card__title">{booking.location_name}</span>
                          </div>
                        </div>
                        <StatusTag status={booking.status} />
                      </div>
                      <div className="lecturer-mobile-card__meta-grid">
                        <div className="lecturer-mobile-card__meta-item">
                          <span className="lecturer-mobile-card__label">Time window</span>
                          <span className="lecturer-mobile-card__value lecturer-mobile-card__value--mono">
                            {formatDateTime(booking.start_time)} → {formatDateTime(booking.end_time)}
                          </span>
                        </div>
                        <div className="lecturer-mobile-card__meta-item">
                          <span className="lecturer-mobile-card__label">Purpose</span>
                          <span className="lecturer-mobile-card__value">{booking.purpose || '—'}</span>
                        </div>
                      </div>
                      {!['rejected', 'cancelled'].includes(booking.status) && (
                        <div className="lecturer-mobile-card__footer">
                          <span className="lecturer-mobile-card__label">Active booking</span>
                          <div className="lecturer-mobile-card__actions">
                            <Popconfirm
                              title="Cancel Reservation"
                              description="Are you sure you want to cancel this booking?"
                              onConfirm={() => cancelBooking(booking.booking_id)}
                              okText="Yes, Cancel"
                              cancelText="No"
                              okButtonProps={{ danger: true }}
                            >
                              <Button
                                className="lecturer-mobile-card__icon-btn"
                                danger
                                icon={<StopOutlined />}
                                aria-label="Cancel reservation"
                                title="Cancel reservation"
                              />
                            </Popconfirm>
                          </div>
                        </div>
                      )}
                    </article>
                  )}
                />
              )}
            </div>
          </Card>
        </Col>

        <Col xs={24} className="dashboard-record-column">
          <Card
            title={<span className="student-dashboard-card-title">Equipment loans</span>}
            extra={<Link to="/devices">Browse devices <span aria-hidden="true">→</span></Link>}
            bordered={false}
            className="student-dashboard-record-card"
          >
            <div className="lecturer-table-desktop">
              <Table
                dataSource={myLoans}
                columns={loanColumns}
                rowKey="loan_id"
                className="dashboard-compact-table"
                loading={skeletonTableLoading(showSkeleton, 4, 5)}
                pagination={{ pageSize: 20, simple: true }}
                locale={{ emptyText: <Empty description="No hardware loans on record" /> }}
                size="small"
                tableLayout="fixed"
              />
            </div>
            <div className="lecturer-cards-mobile">
              {myLoans.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No hardware loans on record" />
              ) : (
                <List
                  dataSource={myLoans}
                  loading={false}
                  pagination={myLoans.length > 20 ? { pageSize: 20, size: 'small', hideOnSinglePage: true } : false}
                  renderItem={(loan) => (
                    <article className="lecturer-mobile-card" key={loan.loan_id}>
                      <div className="lecturer-mobile-card__top">
                        <div className="lecturer-mobile-card__title-group">
                          <div className="lecturer-mobile-card__title">{loan.device_name}</div>
                          <div className="lecturer-mobile-card__sub">
                            {loan.serial_number ? `SN: ${loan.serial_number}` : 'Serial number unavailable'}
                          </div>
                        </div>
                        <StatusTag status={loan.status} />
                      </div>
                      {Array.isArray(loan.selected_accessories) && loan.selected_accessories.length > 0 && (
                        <div className="lecturer-mobile-card__tags">
                          {loan.selected_accessories.map((accessory) => (
                            <Tag key={accessory} style={{ fontSize: 11, background: '#ECEFF4', border: 'none', color: '#4B5565' }}>
                              {accessory}
                            </Tag>
                          ))}
                        </div>
                      )}
                      <div className="lecturer-mobile-card__meta-grid">
                        <div className="lecturer-mobile-card__meta-item">
                          <span className="lecturer-mobile-card__label">Return deadline</span>
                          <span className="lecturer-mobile-card__value lecturer-mobile-card__value--mono">
                            {formatDateTime(loan.expected_return_time)}
                          </span>
                        </div>
                        <div className="lecturer-mobile-card__meta-item">
                          <span className="lecturer-mobile-card__label">Pickup location</span>
                          <span className="lecturer-mobile-card__value">{loan.pickup_location || 'Pending approval'}</span>
                        </div>
                      </div>
                      {['pending', 'pending_lecturer', 'pending_technician'].includes(loan.status) && (
                        <div className="lecturer-mobile-card__footer">
                          <span className="lecturer-mobile-card__label">Awaiting approval</span>
                          <div className="lecturer-mobile-card__actions">
                            <Popconfirm
                              title="Cancel device loan request?"
                              description="The request will be withdrawn from approval."
                              onConfirm={() => cancelLoanRequest(loan.loan_id)}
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
                                loading={loanActionId === loan.loan_id}
                              />
                            </Popconfirm>
                          </div>
                        </div>
                      )}
                    </article>
                  )}
                />
              )}
            </div>
          </Card>
        </Col>
      </Row>

      <BookRoomModal
        isOpen={isBookModalOpen}
        onClose={() => setIsBookModalOpen(false)}
        onBookingCreated={() => fetchStudentData()}
      />
    </div>
  );
}
