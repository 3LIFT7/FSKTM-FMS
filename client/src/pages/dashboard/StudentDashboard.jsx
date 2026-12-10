import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Row, Col, Card, Statistic, Button, Popconfirm, Empty, Space, Typography, Tag, Modal, Form, Rate, Input, message, List , Table } from 'antd';
import {
  CalendarOutlined,
  LaptopOutlined,
  AlertOutlined,
  CompassOutlined,
  PlusOutlined,
  StarFilled,
  StarOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import BookRoomModal from '../booking/BookRoomModal';
import StatusTag from '../../components/StatusTag';
import { formatDateTime } from '../../utils/date';
import './StudentDashboard.css';

const { Title, Text, Paragraph } = Typography;
const RATING_DESC = ['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

export default function StudentDashboard() {
  const { user } = useAuth();
  const [myBookings, setMyBookings] = useState([]);
  const [myLoans, setMyLoans] = useState([]);
  const [myReports, setMyReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [loanActionId, setLoanActionId] = useState(null);

  useEffect(() => {
    fetchStudentData();
  }, []);

  async function fetchStudentData() {
    setLoading(true);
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
        setMyBookings(
          bookData.bookings
            .filter(b => b.user_id === user?.user_id)
            .sort((a, b) => new Date(b.start_time) - new Date(a.start_time))
        );
      }
      if (loanData.success) {
        setMyLoans(
          [...loanData.loans].sort(
            (a, b) => new Date(b.created_at || b.expected_return_time) - new Date(a.created_at || a.expected_return_time)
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
      defaultSortOrder: 'descend',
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
                  <Tag key={acc} color="geekblue" style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 5px', borderRadius: 4 }}>
                    + {acc}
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
      defaultSortOrder: 'descend',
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

  return (
    <div className="student-dashboard">
      {/* Welcome Banner Card */}
      <Card
        className="student-dashboard-hero"
        style={{
          background: 'linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 50%, #172554 100%)',
          borderRadius: 16,
          border: 'none',
          boxShadow: '0 10px 25px rgba(30, 58, 138, 0.15)',
        }}
        bodyStyle={{ padding: 'clamp(16px, 3vw, 24px)' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div className="student-dashboard-welcome">
            <div style={{ display: 'inline-block', marginBottom: 6 }}>
              <Tag color="blue" style={{ borderRadius: 12, fontWeight: 700, padding: '2px 10px', fontSize: 11 }}>
                FSKTM Undergraduate Student
              </Tag>
            </div>
            <Title level={2} style={{ color: '#FFFFFF', margin: 0, fontWeight: 800, fontSize: 'clamp(18px, 4vw, 26px)', lineHeight: 1.25 }}>
              Welcome back, {user?.name}!
            </Title>
            <Paragraph style={{ color: '#BFDBFE', margin: '4px 0 0 0', fontSize: 12 }}>
              Matriculation ID: <strong style={{ color: '#FFFFFF', fontFamily: 'monospace' }}>{user?.matric_or_staff_id}</strong>
            </Paragraph>
          </div>

          <Space className="student-dashboard-actions" wrap size="small">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setIsBookModalOpen(true)}
              style={{ background: '#2563EB', borderColor: '#2563EB', fontWeight: 700 }}
            >
              Request Booking
            </Button>
            <Link to="/devices">
              <Button icon={<LaptopOutlined />} style={{ fontWeight: 600 }}>
                Borrow Devices
              </Button>
            </Link>
            <Link to="/map">
              <Button icon={<CompassOutlined />} style={{ fontWeight: 600 }}>
                Floor Map
              </Button>
            </Link>
          </Space>
        </div>
      </Card>

      {/* KPI Statistics - 3 Columns on both phones and tablets */}
      <Row gutter={[12, 12]}>
        <Col xs={24} sm={12} md={8}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }} bodyStyle={{ padding: 'clamp(10px, 2.5vw, 16px)' }}>
            <Statistic
              title={<span style={{ fontWeight: 600, color: '#64748B', fontSize: 'clamp(10px, 2.2vw, 13px)', lineHeight: 1.2, display: 'block' }}>Reservations</span>}
              value={activeBookingsCount}
              valueStyle={{ fontSize: 'clamp(18px, 4vw, 24px)', fontWeight: 800 }}
              prefix={<CalendarOutlined style={{ color: '#1E3A8A' }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Link to="/devices">
            <Card hoverable bordered={false} style={{ borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }} bodyStyle={{ padding: 'clamp(10px, 2.5vw, 16px)' }}>
              <Statistic
                title={<span style={{ fontWeight: 600, color: '#64748B', fontSize: 'clamp(10px, 2.2vw, 13px)', lineHeight: 1.2, display: 'block' }}>Hardware</span>}
                value={activeLoansCount}
                valueStyle={{ fontSize: 'clamp(18px, 4vw, 24px)', fontWeight: 800 }}
                prefix={<LaptopOutlined style={{ color: '#16A34A' }} />}
              />
            </Card>
          </Link>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }} bodyStyle={{ padding: 'clamp(10px, 2.5vw, 16px)' }}>
            <Statistic
              title={<span style={{ fontWeight: 600, color: '#64748B', fontSize: 'clamp(10px, 2.2vw, 13px)', lineHeight: 1.2, display: 'block' }}>Tickets</span>}
              value={openReportsCount}
              valueStyle={{ fontSize: 'clamp(18px, 4vw, 24px)', fontWeight: 800 }}
              prefix={<AlertOutlined style={{ color: '#F59E0B' }} />}
            />
          </Card>
        </Col>
      </Row>

      {/* Two Column Layout: Reservations & Equipment Loans */}
      <Row gutter={[20, 20]} className="dashboard-records-row">
        <Col xs={24} className="dashboard-record-column">
          <Card
            title={
              <Space>
                <CalendarOutlined style={{ color: '#1E3A8A' }} />
                <span>My Active Reservations</span>
              </Space>
            }
            extra={<Link to="/my-activity">View All &rarr;</Link>}
            bordered={false}
            style={{ borderRadius: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
          >
            <div className="dashboard-table-desktop">
              <Table
                dataSource={myBookings}
                columns={bookingColumns}
                rowKey="booking_id"
                className="dashboard-compact-table student-loan-table"
                loading={loading}
                pagination={{ pageSize: 4, simple: true }}
                locale={{ emptyText: <Empty description="No room reservations scheduled" /> }}
                size="small"
                tableLayout="fixed"
              />
            </div>
            <div className="dashboard-table-mobile">
              <List
                dataSource={myBookings}
                loading={loading}
                pagination={{ pageSize: 4, size: 'small', hideOnSinglePage: true }}
                locale={{ emptyText: <Empty description="No room reservations scheduled" /> }}
                renderItem={(booking) => (
                  <article className="dashboard-mobile-record" key={booking.booking_id}>
                    <div className="dashboard-mobile-record-heading">
                      <div className="dashboard-mobile-record-title">
                        <Text strong>{booking.location_name}</Text>
                        <Text type="secondary">{booking.location_code}</Text>
                      </div>
                      <StatusTag status={booking.status} />
                    </div>
                    <div className="dashboard-mobile-record-details">
                      <div><span>Purpose</span><Text>{booking.purpose || '—'}</Text></div>
                      <div><span>Time window</span><Text>{formatDateTime(booking.start_time)}<br />to {formatDateTime(booking.end_time)}</Text></div>
                    </div>
                    {!['rejected', 'cancelled'].includes(booking.status) && (
                      <div className="dashboard-mobile-record-action">
                        <Popconfirm
                          title="Cancel Reservation"
                          description="Are you sure you want to cancel this booking?"
                          onConfirm={() => cancelBooking(booking.booking_id)}
                          okText="Yes, Cancel"
                          cancelText="No"
                          okButtonProps={{ danger: true }}
                        >
                          <Button size="small" danger>Cancel reservation</Button>
                        </Popconfirm>
                      </div>
                    )}
                  </article>
                )}
              />
            </div>
          </Card>
        </Col>

        <Col xs={24} className="dashboard-record-column">
          <Card
            title={
              <Space>
                <LaptopOutlined style={{ color: '#16A34A' }} />
                <span>Equipment Loan Status</span>
              </Space>
            }
            extra={<Link to="/devices">Browse Hardware &rarr;</Link>}
            bordered={false}
            style={{ borderRadius: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
          >
            <div className="dashboard-table-desktop">
              <Table
                dataSource={myLoans}
                columns={loanColumns}
                rowKey="loan_id"
                className="dashboard-compact-table"
                loading={loading}
                pagination={{ pageSize: 4, simple: true }}
                locale={{ emptyText: <Empty description="No hardware loans on record" /> }}
                size="small"
                tableLayout="fixed"
              />
            </div>
            <div className="dashboard-table-mobile">
              <List
                dataSource={myLoans}
                loading={loading}
                pagination={{ pageSize: 4, size: 'small', hideOnSinglePage: true }}
                locale={{ emptyText: <Empty description="No hardware loans on record" /> }}
                renderItem={(loan) => (
                  <article className="dashboard-mobile-record" key={loan.loan_id}>
                    <div className="dashboard-mobile-record-heading">
                      <div className="dashboard-mobile-record-title">
                        <Text strong>{loan.device_name}</Text>
                        <Text type="secondary">{loan.serial_number ? `SN: ${loan.serial_number}` : 'Serial number unavailable'}</Text>
                      </div>
                      <StatusTag status={loan.status} />
                    </div>
                    {Array.isArray(loan.selected_accessories) && loan.selected_accessories.length > 0 && (
                      <div className="dashboard-mobile-record-tags">
                        {loan.selected_accessories.map((accessory) => <Tag key={accessory} color="geekblue">{accessory}</Tag>)}
                      </div>
                    )}
                    <div className="dashboard-mobile-record-details">
                      <div><span>Return deadline</span><Text>{formatDateTime(loan.expected_return_time)}</Text></div>
                      <div><span>Pickup location</span><Text>{loan.pickup_location || 'Pending technician approval'}</Text></div>
                    </div>
                    {['pending', 'pending_lecturer', 'pending_technician'].includes(loan.status) && (
                      <div className="dashboard-mobile-record-action">
                        <Popconfirm
                          title="Cancel device loan request?"
                          description="The request will be withdrawn from approval."
                          onConfirm={() => cancelLoanRequest(loan.loan_id)}
                          okText="Cancel request"
                          cancelText="Keep request"
                          okButtonProps={{ danger: true }}
                        >
                          <Button size="small" danger loading={loanActionId === loan.loan_id}>Cancel request</Button>
                        </Popconfirm>
                      </div>
                    )}
                  </article>
                )}
              />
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
