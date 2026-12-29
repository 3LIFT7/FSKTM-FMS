import Table from '../../components/PortalTable';
import { useState, useEffect } from 'react';
import { Drawer, Descriptions, Button, Space, Typography, Tag, Popconfirm, Alert, Modal, message } from 'antd';
import { CalendarOutlined, ToolOutlined, EditOutlined, QrcodeOutlined, PictureOutlined } from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import EditRoomModal from '../../components/EditRoomModal';
import EditDeviceModal from '../../components/EditDeviceModal';
import ClassroomQRPlacard from '../../components/ClassroomQRPlacard';
import StatusTag from '../../components/StatusTag';
import dayjs from 'dayjs';
import useDelayedLoading from '../../hooks/useDelayedLoading';
import { Skeleton, SkeletonImage, SkeletonTable } from '../../components/ui/skeleton';

const { Text, Title, Paragraph } = Typography;

export default function RoomDetailModal({ locationId, onClose, onBookClick, onStatusChanged, onRoomUpdated }) {
  const { isStaff, isManager, user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [error, setError] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const approvedBookings = (data?.upcoming_bookings || []).filter(booking => booking.status === 'approved');

  // Sub-modals
  const [isEditRoomOpen, setIsEditRoomOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState(null);
  const [isQRPlacardOpen, setIsQRPlacardOpen] = useState(false);

  useEffect(() => {
    if (!locationId) return;
    fetchDetails();
  }, [locationId]);

  async function fetchDetails() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/locations/${locationId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load room details');
      setData(json.location);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleStatus() {
    if (!data) return;
    const newStatus = data.status === 'maintenance' ? 'available' : 'maintenance';
    setStatusUpdating(true);
    try {
      const res = await fetch(`/api/locations/${data.location_id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          status: newStatus,
          reason: `Manual status change by ${user?.name} (${user?.role})`,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Status update failed');
      setData(prev => ({ ...prev, status: newStatus }));
      message.success(`Room status changed to ${newStatus}`);
      if (onStatusChanged) onStatusChanged(data.location_id, newStatus);
      if (onRoomUpdated) onRoomUpdated();
    } catch (err) {
      message.error(err.message);
    } finally {
      setStatusUpdating(false);
    }
  }

  const deviceColumns = [
    {
      title: 'Equipment',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => (
        <div>
          <Space size={6} wrap>
            <Text strong>{name}</Text>
            {record.category && (
              <Tag color="blue" style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 6px' }}>
                {record.category}
              </Tag>
            )}
          </Space>
          <div style={{ fontSize: 11, color: '#94A3B8', fontFamily: 'monospace', display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
            <span>SN: {record.serial_number}</span>
            {record.barcode && (
              <span style={{ color: '#0369A1' }}>• Barcode: {record.barcode}</span>
            )}
          </div>
          {record.specs && (
            <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
              {record.specs}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (status) => <StatusTag status={status} />,
    },
    ...(isStaff
      ? [
          {
            title: 'Action',
            key: 'action',
            width: 70,
            render: (_, record) => (
              <Button
                size="small"
                icon={<EditOutlined />}
                onClick={() => setEditingDevice(record)}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <Drawer
        className={isStaff ? "facility-detail-drawer" : "student-portal-drawer facility-detail-drawer"}
        title={
          data ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 16 }}>{data.name}</div>
                <div style={{ fontSize: 12, color: '#64748B' }}>Code: {data.code}</div>
              </div>
              <StatusTag status={data.status} />
            </div>
          ) : (
            'Facility Details'
          )
        }
        placement="right"
        width={typeof window !== 'undefined' && window.innerWidth < 480 ? '100%' : 480}
        open={Boolean(locationId)}
        onClose={onClose}
        extra={
          isStaff && data && (
            <Button
              icon={<EditOutlined />}
              onClick={() => setIsEditRoomOpen(true)}
            >
              Edit
            </Button>
          )
        }
      >
        {loading ? (showSkeleton ? (
          <div className="fms-skeleton-room-detail" aria-busy="true" aria-label="Loading room details">
            <Skeleton className="fms-skeleton-title" style={{ width: '62%' }} />
            <SkeletonImage />
            <div className="fms-skeleton-card"><Skeleton className="fms-skeleton-title" /><SkeletonTable rows={3} columns={2} /></div>
            <div className="fms-skeleton-card"><Skeleton className="fms-skeleton-title" /><SkeletonTable rows={3} columns={3} /></div>
          </div>
        ) : <div style={{ minHeight: 240 }} aria-busy="true" />
        ) : error ? (
          <Alert type="error" message={error} showIcon />
        ) : data ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Status Alert for maintenance */}
            {data.status === 'maintenance' && (
              <Alert
                type="warning"
                showIcon
                icon={<ToolOutlined />}
                message="Under Active Maintenance"
                description="This facility is currently offline for repairs and automatically hidden from booking reservation calendars."
              />
            )}

            {/* Room Display Image Banner (if added) */}
            {data.image_url && (
              <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid #E2E8F0', maxHeight: 200, position: 'relative' }}>
                <img
                  src={data.image_url}
                  alt={data.name}
                  referrerPolicy="no-referrer"
                  style={{ width: '100%', height: 200, objectFit: 'cover', display: 'block' }}
                  onError={(e) => {
                    e.target.style.display = 'none';
                    const fallback = e.target.parentElement?.querySelector('.image-fallback');
                    if (fallback) fallback.style.display = 'flex';
                  }}
                />
                <div
                  className="image-fallback"
                  style={{
                    display: 'none',
                    height: 120,
                    background: '#F8FAFC',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'column',
                    gap: 6,
                    color: '#64748B',
                    fontSize: 12,
                    padding: 16,
                    textAlign: 'center',
                  }}
                >
                  <PictureOutlined style={{ fontSize: 28, color: '#94A3B8' }} />
                  <span style={{ fontWeight: 600 }}>Image link could not be loaded</span>
                  <span style={{ fontSize: 11, color: '#94A3B8', wordBreak: 'break-all' }}>{data.image_url}</span>
                </div>
              </div>
            )}

            {/* Room Descriptions (Section 6) */}
            <Descriptions bordered column={1} size="small">
              <Descriptions.Item label="Floor Level">{data.floor}</Descriptions.Item>
              <Descriptions.Item label="Seating Capacity">{data.capacity} seats</Descriptions.Item>
              <Descriptions.Item label="Category">{data.category || 'Laboratory'}</Descriptions.Item>
              <Descriptions.Item label="Description">{data.description || '-'}</Descriptions.Item>
              <Descriptions.Item label="Current Status">
                <StatusTag status={data.status} />
              </Descriptions.Item>
            </Descriptions>

            {/* Approved room booking times */}
            {approvedBookings.length > 0 && <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <CalendarOutlined style={{ color: '#1D4ED8' }} />
                <Text strong style={{ fontSize: 14 }}>Approved Bookings</Text>
              </div>
              {approvedBookings.length ? (
                <div style={{ border: '1px solid #E2E8F0', borderRadius: 8, overflow: 'hidden' }}>
                  {approvedBookings.map((booking, index) => (
                    <div key={booking.booking_id} style={{ padding: '10px 12px', borderTop: index ? '1px solid #E2E8F0' : 'none' }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{dayjs(booking.start_time).format('ddd, D MMM YYYY')}</div>
                      <div style={{ color: '#475569', fontSize: 12 }}>{dayjs(booking.start_time).format('HH:mm')}–{dayjs(booking.end_time).format('HH:mm')}</div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>}

            {/* In-room Equipment Section */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text strong style={{ fontSize: 14 }}>
                  In-Room Installed Hardware ({data.devices?.length || 0})
                </Text>
              </div>
              <Table
                dataSource={data.devices || []}
                columns={deviceColumns}
                rowKey="device_id"
                size="small"
                pagination={false}
                locale={{ emptyText: 'No dedicated equipment recorded in this room' }}
              />
            </div>

            {/* Action Buttons based on User Role */}
            <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid #F1F5F9' }}>
              <Space direction="vertical" style={{ width: '100%' }} size="middle">
                {!isStaff && (data.status !== 'maintenance' ? (
                  <Button
                    type="primary"
                    block
                    size="large"
                    icon={<CalendarOutlined />}
                    onClick={() => {
                      onClose();
                      if (onBookClick) onBookClick(data);
                    }}
                    style={{ fontWeight: 600 }}
                  >
                    Book This Facility
                  </Button>
                ) : (
                  <Button block size="large" disabled>
                    Unavailable for Booking (Under Maintenance)
                  </Button>
                ))}

                {isStaff && (
                  <Popconfirm
                    title="Change Facility Operational Status"
                    description={`Toggle this facility status to ${data.status === 'maintenance' ? 'Available' : 'Maintenance'}?`}
                    onConfirm={handleToggleStatus}
                    okText="Yes, Toggle"
                    cancelText="Cancel"
                  >
                    <Button
                      block
                      loading={statusUpdating}
                      style={{
                        background: data.status === 'maintenance' ? '#16A34A' : '#B45309',
                        borderColor: data.status === 'maintenance' ? '#16A34A' : '#B45309',
                        color: '#FFFFFF',
                        fontWeight: 600,
                      }}
                    >
                      {data.status === 'maintenance' ? 'Restore to Operational (Available)' : 'Place Under Maintenance'}
                    </Button>
                  </Popconfirm>
                )}

                {isStaff ? (
                  <Button
                    block
                    icon={<QrcodeOutlined />}
                    onClick={() => setIsQRPlacardOpen(true)}
                    style={{
                      fontWeight: 600,
                      color: 'var(--facility-qr-text, #1E3A8A)',
                      borderColor: 'var(--facility-qr-border, #93C5FD)',
                      background: 'var(--facility-qr-bg, #EFF6FF)'
                    }}
                  >
                    View / Print Classroom QR Placard
                  </Button>
                ) : (
                  <Button
                    block
                    icon={<QrcodeOutlined />}
                    href={`/qr/${encodeURIComponent(data.code || data.location_id)}`}
                    style={{ fontWeight: 600 }}
                  >
                    Open Quick QR Portal
                  </Button>
                )}
              </Space>
            </div>
          </div>
        ) : null}
      </Drawer>

      {/* Classroom QR Placard Modal */}
      {isStaff && isQRPlacardOpen && data && (
        <Modal
          open={isQRPlacardOpen}
          onCancel={() => setIsQRPlacardOpen(false)}
          footer={null}
          width={720}
          centered
          zIndex={1200}
          destroyOnClose
          getContainer={() => document.body}
          className="qr-placard-modal"
          styles={{ body: { padding: 16 } }}
        >
          <ClassroomQRPlacard location={data} />
        </Modal>
      )}

      {/* Edit Room Modal */}
      {isEditRoomOpen && data && (
        <EditRoomModal
          isOpen={isEditRoomOpen}
          location={data}
          onClose={() => setIsEditRoomOpen(false)}
          onSaved={(updatedLoc) => {
            if (updatedLoc) {
              setData(prev => ({ ...prev, ...updatedLoc }));
            }
            fetchDetails();
            if (onRoomUpdated) onRoomUpdated();
          }}
        />
      )}

      {/* Edit Device Modal */}
      {editingDevice && (
        <EditDeviceModal
          isOpen={Boolean(editingDevice)}
          device={editingDevice}
          onClose={() => setEditingDevice(null)}
          onSaved={() => fetchDetails()}
        />
      )}
    </>
  );
}
