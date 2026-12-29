import Table from '../../components/ResponsiveTable';
import { useState, useEffect, useMemo } from 'react';
import { Card, Tabs, Button, Popconfirm, Empty, Space, Typography, Tag, message } from 'antd';
import { CalendarOutlined, LaptopOutlined, AlertOutlined, DeleteOutlined } from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import StatusTag from '../../components/StatusTag';
import { formatDateTime } from '../../utils/date';
import { isBookingEnded, isLoanEnded } from '../../utils/activity';
import PageHeader from '../../components/PageHeader';
import useDelayedLoading from '../../hooks/useDelayedLoading';
import { skeletonTableLoading } from '../../components/ui/skeleton';

const { Text } = Typography;
const RATING_DESC = ['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];
const ACTIVITY_PAGE_SIZE = 20;
const activityPagination = {
  pageSize: ACTIVITY_PAGE_SIZE,
  position: ['bottomRight'],
  showSizeChanger: false,
  showLessItems: true,
  hideOnSinglePage: true,
};

export default function MyActivity() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('bookings');
  const [allBookings, setAllBookings] = useState([]);
  const [allLoans, setAllLoans] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [loanActionId, setLoanActionId] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    fetchMyData();
    const timer = setInterval(() => { setNow(Date.now()); fetchMyData(true); }, 30000);
    return () => clearInterval(timer);
  }, []);

  async function fetchMyData(silent = false) {
    if (silent !== true) setLoading(true);
    try {
      const [bRes, lRes, rRes] = await Promise.all([
        fetch('/api/bookings?include_history=true'),
        fetch('/api/device-loans?include_history=true'),
        fetch('/api/issues'),
      ]);
      const bData = await bRes.json();
      const lData = await lRes.json();
      const rData = await rRes.json();

      if (bData.success) {
        setAllBookings(
          bData.bookings
            .filter((b) => b.user_id != null && user?.user_id != null && Number(b.user_id) === Number(user.user_id))
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || a.booking_id - b.booking_id)
        );
      }
      if (lData.success) {
        setAllLoans(
          lData.loans
            .filter((loan) => loan.user_id != null && user?.user_id != null && Number(loan.user_id) === Number(user.user_id))
            .sort(
            (a, b) => new Date(a.created_at) - new Date(b.created_at) || a.loan_id - b.loan_id
            )
        );
      }
      if (rData.success) {
        setReports(
          [...rData.reports].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        );
      }
    } catch (err) {
      console.error(err);
      message.error('Failed to load activity records');
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelBooking(id) {
    try {
      const res = await fetch(`/api/bookings/${id}`, { method: 'DELETE', credentials: 'include' });
      if (res.ok) {
        message.success('Reservation cancelled');
        fetchMyData();
      } else {
        const data = await res.json();
        message.error(data.error || 'Failed to cancel reservation');
      }
    } catch (err) {
      message.error(err.message);
    }
  }

  async function handleCancelLoan(id) {
    setLoanActionId(id);
    try {
      const res = await fetch(`/api/device-loans/${id}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to cancel device loan request');
      message.success(data.message);
      await fetchMyData();
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoanActionId(null);
    }
  }

  const bookings = useMemo(
    () => allBookings.filter((booking) => isBookingEnded(booking, now)),
    [allBookings, now]
  );
  const loans = useMemo(
    () => allLoans.filter((loan) => isLoanEnded(loan)),
    [allLoans]
  );

  const bookingColumns = [
    {
      title: 'Facility',
      dataIndex: 'location_name',
      key: 'location_name',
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
    },
    {
      title: 'Time Window',
      key: 'time',
      sorter: (a, b) => new Date(a.start_time) - new Date(b.start_time),
      render: (_, record) => (
        <span style={{ fontSize: 12, fontFamily: 'monospace' }}>
          {formatDateTime(record.start_time)} &rarr; {formatDateTime(record.end_time)}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => <StatusTag status={status} />,
    },
    ...(bookings.some((booking) => !isBookingEnded(booking, now)) ? [{
      title: 'Action',
      key: 'action',
      render: (_, record) => {
        if (isBookingEnded(record, now)) return null;
        return (
          <Popconfirm
            title="Cancel Reservation"
            description="Are you sure you want to cancel this booking?"
            onConfirm={() => handleCancelBooking(record.booking_id)}
            okText="Yes, Cancel"
            cancelText="No"
            okButtonProps={{ danger: true }}
          >
            <Button size="small" danger type="link" icon={<DeleteOutlined />}>
              Cancel
            </Button>
          </Popconfirm>
        );
      },
    }] : []),
  ];

  const loanColumns = [
    {
      title: 'Hardware Item & Accessories',
      dataIndex: 'device_name',
      key: 'device_name',
      render: (text, record) => {
        const selAcc = Array.isArray(record.selected_accessories) ? record.selected_accessories : [];
        return (
          <div>
            <Text strong>{text}</Text>
            <div style={{ fontSize: 11, color: '#94A3B8', fontFamily: 'monospace' }}>
              Serial: {record.serial_number}
            </div>
            {selAcc.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                {selAcc.map((acc) => (
                  <Tag key={acc} color="geekblue" style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 6px', borderRadius: 4 }}>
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
      title: 'Category',
      dataIndex: 'device_category',
      key: 'category',
      render: (cat, record) => <Tag color="blue">{cat || record.category || 'Hardware'}</Tag>,
    },
    {
      title: 'Return Deadline',
      dataIndex: 'expected_return_time',
      key: 'expected_return_time',
      sorter: (a, b) => new Date(a.expected_return_time) - new Date(b.expected_return_time),
      render: (time, record) => (
        <Space orientation="vertical" size={2}>
          <span>{formatDateTime(time)}</span>
          {record.is_overdue && <Tag color="error">Overdue</Tag>}
        </Space>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => <StatusTag status={status} />,
    },
    {
      title: 'Pickup Location',
      dataIndex: 'pickup_location',
      key: 'pickup_location',
      render: (location) => location || <Text type="secondary">Provided after technician approval</Text>,
    },
    ...(user && ['student', 'lecturer'].includes(user.role)
      && loans.some((loan) => ['pending', 'pending_lecturer', 'pending_technician'].includes(loan.status)) ? [{
      title: 'Action',
      key: 'action',
      render: (_, record) => ['student', 'lecturer'].includes(user?.role)
        && ['pending', 'pending_lecturer', 'pending_technician'].includes(record.status)
        && (
          <Popconfirm
            title="Cancel device loan request?"
            description="The request will be withdrawn from approval."
            onConfirm={() => handleCancelLoan(record.loan_id)}
            okText="Cancel request"
            cancelText="Keep request"
            okButtonProps={{ danger: true }}
          >
            <Button size="small" danger loading={loanActionId === record.loan_id} icon={<DeleteOutlined />}>Cancel</Button>
          </Popconfirm>
        ),
    }] : []),
  ];

  const reportColumns = [
    {
      title: 'Ticket ID',
      dataIndex: 'report_id',
      key: 'report_id',
      render: (id) => <Text code>#{id}</Text>,
    },
    {
      title: 'Location / Item',
      key: 'target',
      render: (_, record) => record.location_name || record.device_name || 'Faculty Facility',
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: 'Reported Date',
      dataIndex: 'created_at',
      key: 'created_at',
      sorter: (a, b) => new Date(a.created_at) - new Date(b.created_at),
      render: (d) => formatDateTime(d),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => <StatusTag status={status} />,
    },
  ];

  const tabItems = [
    {
      key: 'bookings',
      label: (
        <span>
          <CalendarOutlined style={{ marginRight: 6 }} />
          Room Reservations ({bookings.length})
        </span>
      ),
      children: (
        <Table
          dataSource={bookings}
          columns={bookingColumns}
          rowKey="booking_id"
          loading={skeletonTableLoading(showSkeleton, 5, 6)}
          pagination={activityPagination}
          size="small"
          locale={{ emptyText: <Empty description="No room reservations found" /> }}
        />
      ),
    },
    {
      key: 'loans',
      label: (
        <span>
          <LaptopOutlined style={{ marginRight: 6 }} />
          Device Loans ({loans.length})
        </span>
      ),
      children: (
        <Table
          dataSource={loans}
          columns={loanColumns}
          rowKey="loan_id"
          loading={skeletonTableLoading(showSkeleton, 5, 6)}
          pagination={activityPagination}
          size="small"
          locale={{ emptyText: <Empty description="No hardware loans found" /> }}
        />
      ),
    },
    {
      key: 'reports',
      label: (
        <span>
          <AlertOutlined style={{ marginRight: 6 }} />
          Damage Reports ({reports.length})
        </span>
      ),
      children: (
        <Table
          dataSource={reports}
          columns={reportColumns}
          rowKey="report_id"
          loading={skeletonTableLoading(showSkeleton, 5, 6)}
          pagination={activityPagination}
          size="small"
          locale={{ emptyText: <Empty description="No damage reports submitted" /> }}
        />
      ),
    },
  ];

  return (
    <div className="student-portal-page student-portal-activity" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageHeader
        title="My Activity & Bookings"
        subtitle="Track room reservations, equipment loans, and damage reports"
      />

      <Card bordered={false}>
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabItems} />
      </Card>
    </div>
  );
}
