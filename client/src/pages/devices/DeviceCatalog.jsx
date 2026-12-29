import { useState, useEffect, useMemo } from 'react';
import { Card, Row, Col, Input, Select, Button, Tag, Typography, Empty } from 'antd';
import { LaptopOutlined, SearchOutlined, AppstoreAddOutlined, EnvironmentOutlined, HistoryOutlined, StarFilled, DownOutlined } from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import BorrowDeviceModal from './BorrowDeviceModal';
import DeviceDetailModal from '../../components/DeviceDetailModal';
import StatusTag from '../../components/StatusTag';
import PageHeader from '../../components/PageHeader';
import useDelayedLoading from '../../hooks/useDelayedLoading';
import { Skeleton, SkeletonImage } from '../../components/ui/skeleton';

const { Text, Paragraph } = Typography;

export default function DeviceCatalog() {
  const { user } = useAuth();
  const isStaff = ['technician', 'manager'].includes(user?.role);
  const isStudent = user?.role === 'student';
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedDeviceForLoan, setSelectedDeviceForLoan] = useState(null);
  const [viewingDeviceHistory, setViewingDeviceHistory] = useState(null);
  const [expandedAccessories, setExpandedAccessories] = useState({});
  const showSkeleton = useDelayedLoading(loading);

  const toggleAccessories = (deviceId) => {
    setExpandedAccessories((prev) => ({ ...prev, [deviceId]: !prev[deviceId] }));
  };

  useEffect(() => {
    fetchDevices();
  }, [isStaff]);

  async function fetchDevices() {
    setLoading(true);
    try {
      const url = isStaff ? '/api/devices' : '/api/devices?is_loanable=true';
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) setDevices(data.devices);
    } catch (err) {
      console.error('Error loading devices:', err);
    } finally {
      setLoading(false);
    }
  }

  const categories = useMemo(() => {
    const list = devices
      .filter(d => isStaff || (d.is_loanable && !d.location_id))
      .map(d => d.category)
      .filter(Boolean);
    return ['All', ...new Set(list)];
  }, [devices, isStaff]);

  const filteredDevices = useMemo(() => {
    return devices.filter(d => {
      if (!isStaff && (!d.is_loanable || Boolean(d.location_id))) return false;
      if (categoryFilter !== 'All' && d.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && d.status !== statusFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        const accMatch = Array.isArray(d.accessories) && d.accessories.some((a) => a.toLowerCase().includes(q));
        const locMatch = d.location_name && d.location_name.toLowerCase().includes(q);
        return (
          d.name.toLowerCase().includes(q) ||
          d.serial_number.toLowerCase().includes(q) ||
          (d.specs && d.specs.toLowerCase().includes(q)) ||
          accMatch ||
          locMatch
        );
      }
      return true;
    });
  }, [devices, categoryFilter, statusFilter, search, isStaff]);

  return (
    <div className="student-portal-page student-portal-devices">
      <PageHeader
        title="Hardware & Equipment Catalog"
        subtitle="Borrow VR headsets, mobile testing gear, microcontrollers, and lab equipment for academic projects"
      />

      {/* Filter Row */}
      <Card bordered={false} className="device-filter-card">
        <Row gutter={[16, 16]} align="middle" className="device-filter-row">
          <Col xs={24} md={10} className="device-filter-col device-filter-search-col">
            <Input
              prefix={<SearchOutlined style={{ color: '#6B7487' }} />}
              placeholder="Search devices"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              allowClear
            />
          </Col>

          <Col xs={12} md={7} className="device-filter-col">
            <Select
              style={{ width: '100%' }}
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={categories.map(c => ({ value: c, label: c === 'All' ? 'All Categories' : c }))}
            />
          </Col>

          <Col xs={12} md={7} className="device-filter-col">
            <Select
              style={{ width: '100%' }}
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'All', label: 'All Statuses' },
                { value: 'available', label: 'Available Only' },
                { value: 'checked_out', label: 'Checked Out' },
                { value: 'maintenance', label: 'Under Maintenance' },
              ]}
            />
          </Col>
        </Row>
      </Card>

      {/* Device Cards Grid */}
      {loading ? (showSkeleton ? (
        <Row gutter={[20, 20]} className="device-catalog-grid" aria-busy="true" aria-label="Loading devices">
          {Array.from({ length: 8 }, (_, index) => (
            <Col xs={24} sm={12} lg={8} xl={6} key={index} className="device-catalog-col">
              <Card bordered={false} style={{ height: '100%' }}>
                <SkeletonImage style={{ minHeight: 148, marginBottom: 16 }} />
                <Skeleton className="fms-skeleton-title" style={{ width: '70%', marginBottom: 10 }} />
                <Skeleton className="fms-skeleton-line" style={{ width: '44%', marginBottom: 12 }} />
                <Skeleton className="fms-skeleton-line" style={{ width: '92%', marginBottom: 8 }} />
                <Skeleton className="fms-skeleton-line" style={{ width: '78%', marginBottom: 24 }} />
                <Skeleton className="fms-skeleton-button" style={{ width: '100%' }} />
              </Card>
            </Col>
          ))}
        </Row>
      ) : <div style={{ minHeight: 280 }} aria-busy="true" />) : filteredDevices.length === 0 ? (
        <Card bordered={false}>
          <Empty description="No hardware equipment found matching your filter criteria" />
        </Card>
      ) : (
        <Row gutter={[20, 20]} className="device-catalog-grid">
          {filteredDevices.map(d => {
            const isAvailable = d.status === 'available';
            const isFixedInLab = !d.is_loanable || Boolean(d.location_id);
            const isDisabledForStudent = isStudent && isFixedInLab;
            const canBorrow = isAvailable && !isDisabledForStudent;
            const accessories = Array.isArray(d.accessories) ? d.accessories : [];
            const isAccExpanded = Boolean(expandedAccessories[d.device_id]);
            const loanCount = Number(d.loan_count || 0);
            return (
              <Col xs={24} sm={12} lg={8} xl={6} key={d.device_id} className="device-catalog-col">
                <Card
                  hoverable
                  className="device-catalog-card"
                  style={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                  bodyStyle={{
                    display: 'flex',
                    flexDirection: 'column',
                    flex: 1,
                    padding: 20,
                  }}
                >
                  <div className="device-card-header">
                    <div className="device-card-media">
                      {d.image_url ? (
                        <img
                          src={d.image_url}
                          alt={d.name}
                          referrerPolicy="no-referrer"
                          className="device-card-thumb"
                          onError={(e) => {
                            e.target.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="device-card-icon-box">
                          <LaptopOutlined />
                        </div>
                      )}
                    </div>

                    <div className="device-card-title-inline">
                      <Text strong className="device-card-title">
                        {d.name}
                      </Text>
                      <div className="device-card-sn">
                        SN: {d.serial_number}
                      </div>
                    </div>

                    <div className="device-card-status">
                      <StatusTag status={d.status} />
                      {isStaff && d.avg_rating && (
                        <Tag className="device-card-rating">
                          <StarFilled style={{ color: '#D97706', marginRight: 3 }} />
                          {d.avg_rating} ({d.rating_count})
                        </Tag>
                      )}
                    </div>
                  </div>

                  <div className="device-card-title-stacked">
                    <Text strong className="device-card-title">
                      {d.name}
                    </Text>
                    <div className="device-card-sn">
                      SN: {d.serial_number}
                    </div>
                  </div>

                  {d.specs && (
                    <Paragraph
                      type="secondary"
                      ellipsis={{ rows: 2 }}
                      className="device-card-specs"
                    >
                      {d.specs}
                    </Paragraph>
                  )}

                  {accessories.length > 0 && (
                    <div className="device-card-accessories">
                      <button
                        type="button"
                        className="device-accessories-toggle"
                        aria-expanded={isAccExpanded}
                        onClick={() => toggleAccessories(d.device_id)}
                      >
                        <span className="device-accessories-toggle__label">
                          <AppstoreAddOutlined className="device-accessories-icon" />
                          <span>Optional accessories ({accessories.length})</span>
                        </span>
                        <DownOutlined className={`device-accessories-chevron${isAccExpanded ? ' is-open' : ''}`} />
                      </button>

                      <div className="device-accessories-heading-desktop">
                        <AppstoreAddOutlined className="device-accessories-icon" />
                        <span>Optional accessories ({accessories.length})</span>
                      </div>

                      <div className={`device-accessories-chips${isAccExpanded ? ' is-expanded' : ''}`}>
                        {(isAccExpanded ? accessories : accessories.slice(0, 3)).map((acc) => (
                          <Tag key={acc} className="device-accessory-tag">
                            {acc}
                          </Tag>
                        ))}
                        {!isAccExpanded && accessories.length > 3 && (
                          <Tag className="device-accessory-tag is-more">
                            +{accessories.length - 3} more
                          </Tag>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="device-card-footer">
                    <div className="device-card-meta">
                      <Tag className="device-card-category">{d.category || 'General Pool'}</Tag>
                      {isFixedInLab ? (
                        <Text type="secondary" className="device-card-pool">
                          <EnvironmentOutlined style={{ marginRight: 4 }} />
                          {d.location_name || 'Assigned Room'}
                        </Text>
                      ) : (
                        <Text type="secondary" className="device-card-pool">
                          Portable pool
                        </Text>
                      )}
                    </div>

                    <div className="device-card-actions">
                      {isStaff && (
                        <Button
                          icon={<HistoryOutlined />}
                          className="device-card-action-btn"
                          onClick={() => setViewingDeviceHistory(d)}
                          title="View Device Borrowing History & Specs"
                        >
                          History ({loanCount})
                        </Button>
                      )}
                      <Button
                        type="primary"
                        className="device-card-action-btn is-primary"
                        disabled={!canBorrow}
                        onClick={() => setSelectedDeviceForLoan(d)}
                      >
                        {isDisabledForStudent
                          ? 'Fixed in Lab / Room'
                          : isAvailable
                          ? 'Request Loan'
                          : d.status === 'checked_out'
                          ? 'Checked Out'
                          : 'Unavailable'}
                      </Button>
                    </div>
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      )}

      <BorrowDeviceModal
        isOpen={Boolean(selectedDeviceForLoan)}
        device={selectedDeviceForLoan}
        onClose={() => setSelectedDeviceForLoan(null)}
        onRequested={() => fetchDevices()}
      />

      {isStaff && viewingDeviceHistory && (
        <DeviceDetailModal
          isOpen={Boolean(viewingDeviceHistory)}
          device={viewingDeviceHistory}
          initialTab="history"
          canEdit={false}
          onClose={() => setViewingDeviceHistory(null)}
        />
      )}
    </div>
  );
}
