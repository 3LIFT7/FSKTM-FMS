import Table from './PortalTable';
import { useState, useEffect, useRef } from 'react';
import { Modal, Descriptions, Tag, Button, Typography, Space, message, Tabs, Empty, Rate } from 'antd';
import { LaptopOutlined, EditOutlined, BarcodeOutlined, FileTextOutlined, EnvironmentOutlined, CopyOutlined, AppstoreAddOutlined, HistoryOutlined, StarFilled, PrinterOutlined, CloseOutlined } from '@ant-design/icons';
import StatusTag from './StatusTag';
import { formatDateTime } from '../utils/date';
import { useAuth } from '../context/AuthContext';
import useDelayedLoading from '../hooks/useDelayedLoading';
import { SkeletonTable } from './ui/skeleton';
import './DeviceDetailModal.css';

const { Text, Paragraph } = Typography;

export default function DeviceDetailModal({
  isOpen,
  onClose,
  device,
  onEdit,
  canEdit = true,
  initialTab = 'details',
}) {
  const { user } = useAuth();
  const isStaff = ['technician', 'manager'].includes(user?.role);
  const [activeTab, setActiveTab] = useState(isStaff ? initialTab : 'details');
  const [fullDevice, setFullDevice] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const showHistorySkeleton = useDelayedLoading(loadingDetails);
  const historyPrintRef = useRef(null);

  useEffect(() => {
    if (isOpen && device) {
      setActiveTab(isStaff ? (initialTab || 'details') : 'details');
      setFullDevice(device);
      if (isStaff) {
        fetchDeviceHistory(device.device_id);
      }
    }
  }, [isOpen, device, initialTab, isStaff]);

  async function fetchDeviceHistory(deviceId) {
    if (!deviceId) return;
    setLoadingDetails(true);
    try {
      const res = await fetch(`/api/devices/${deviceId}`, { credentials: 'include' });
      const data = await res.json();
      if (data.success && data.device) {
        setFullDevice(data.device);
      }
    } catch (err) {
      console.error('Error loading device history:', err);
    } finally {
      setLoadingDetails(false);
    }
  }

  if (!device) return null;

  const currentDevice = fullDevice || device;
  const accessories = Array.isArray(currentDevice.accessories) ? currentDevice.accessories : [];
  const loanHistory = Array.isArray(currentDevice.loan_history)
    ? currentDevice.loan_history
    : Array.isArray(currentDevice.recent_loans)
    ? currentDevice.recent_loans
    : [];

  const approvedLoanHistory = loanHistory.filter((loan) =>
    loan.status === 'returned' || (loan.archived_at && loan.status === 'approved')
  );
  const totalBorrowed = approvedLoanHistory.length;

  function printBorrowingHistory() {
    const printWindow = window.open('', '_blank', 'width=1000,height=800');
    if (!printWindow) {
      message.error('Allow pop-ups to print the borrowing history.');
      return;
    }

    const doc = printWindow.document;
    doc.title = `${currentDevice.name || 'Device'} - Borrowing History`;
    const style = doc.createElement('style');
    style.textContent = `
      @page { margin: 16mm; }
      body { font-family: Arial, sans-serif; color: #172033; font-size: 12px; margin: 0; }
      h1 { font-size: 20px; margin: 0 0 4px; }
      .print-subtitle { color: #64748b; margin-bottom: 18px; }
      Table { width: 100%; border-collapse: collapse; }
      th, td { padding: 8px; border: 1px solid #d9d9d9; text-align: left; vertical-align: top; }
      th { background: #fafafa; font-weight: 600; }
      .ant-pagination { display: none; }
    `;
    doc.head.appendChild(style);

    const header = doc.createElement('header');
    const title = doc.createElement('h1');
    title.textContent = `${currentDevice.name || 'Device'} - Borrowing History`;
    const subtitle = doc.createElement('div');
    subtitle.className = 'print-subtitle';
    subtitle.textContent = `Serial: ${currentDevice.serial_number || '—'}  |  Asset ID: #${currentDevice.device_id}  |  ${totalBorrowed} record${totalBorrowed === 1 ? '' : 's'}`;
    header.append(title, subtitle);

    const content = doc.createElement('main');
    content.innerHTML = historyPrintRef.current?.innerHTML || '';
    doc.body.append(header, content);

    printWindow.addEventListener('load', () => {
      printWindow.focus();
      printWindow.print();
      printWindow.close();
    }, { once: true });
    doc.close();
  }

  const copyBarcode = () => {
    if (currentDevice.barcode) {
      navigator.clipboard.writeText(currentDevice.barcode);
      message.success(`Copied barcode "${currentDevice.barcode}" to clipboard!`);
    }
  };

  const copySerial = () => {
    if (currentDevice.serial_number) {
      navigator.clipboard.writeText(currentDevice.serial_number);
      message.success(`Copied serial number "${currentDevice.serial_number}" to clipboard!`);
    }
  };

  const historyColumns = [
    {
      title: 'Loan',
      dataIndex: 'loan_id',
      key: 'loan_id',
      width: 78,
      render: (loanId) => <Text code>#{loanId}</Text>,
    },
    {
      title: 'Borrower',
      key: 'borrower',
      width: 190,
      render: (_, loan) => (
        <div>
          <Text strong>{loan.borrower_name || '—'}</Text>
          <div><Text type="secondary" style={{ fontSize: 12 }}>{loan.matric_or_staff_id || loan.user_role || '—'}</Text></div>
        </div>
      ),
    },
    {
      title: 'Purpose',
      dataIndex: 'purpose',
      key: 'purpose',
      ellipsis: true,
      render: (purpose) => purpose || '—',
    },
    {
      title: 'Borrowed',
      dataIndex: 'checkout_time',
      key: 'checkout_time',
      width: 132,
      render: (time) => time ? formatDateTime(time) : 'Approved, not collected',
    },
    {
      title: 'Returned',
      dataIndex: 'actual_return_time',
      key: 'actual_return_time',
      width: 132,
      render: (time, loan) => time ? formatDateTime(time) : loan.status === 'checked_out' ? 'On loan' : '—',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (status) => <StatusTag status={status} />,
    },
  ];

  return (
    <Modal
      className="device-detail-modal"
      wrapClassName="device-detail-modal-wrap"
      open={isOpen}
      onCancel={onClose}
      closable={false}
      footer={
        <div className="device-detail-footer">
          <span className="device-detail-footer-meta">
            Asset ID: #{currentDevice.device_id}{isStaff ? ` • Total Loan Records: ${totalBorrowed}` : ''}
          </span>
          <div className="device-detail-footer-actions">
            <Button className="device-detail-close-action" onClick={onClose}>Close</Button>
            {canEdit && onEdit && (
              <Button
                type="primary"
                icon={<EditOutlined />}
                onClick={() => {
                  onClose();
                  onEdit(currentDevice);
                }}
              >
                Edit Asset
              </Button>
            )}
          </div>
        </div>
      }
      centered
      destroyOnClose
      width={780}
      title={
        <div className="device-detail-header">
          <div className="device-detail-header-left">
            <div className="device-detail-header-icon">
              <LaptopOutlined />
            </div>
            <div className="device-detail-header-text">
              <div className="device-detail-header-title">
                {currentDevice.name}
              </div>
              <div className="device-detail-header-subtitle">
                <span>{currentDevice.category || 'Hardware'} • SN: {currentDevice.serial_number}</span>
                <span className="device-detail-status-mobile">
                  <StatusTag status={currentDevice.status} />
                </span>
                {isStaff && currentDevice.avg_rating && (
                  <Tag color="gold" style={{ margin: 0, fontWeight: 700, fontSize: 11 }}>
                    <StarFilled style={{ color: '#F59E0B', marginRight: 3 }} />
                    {currentDevice.avg_rating} / 5 ({currentDevice.rating_count})
                  </Tag>
                )}
              </div>
            </div>
          </div>
          <div className="device-detail-header-actions">
            <span className="device-detail-status-desktop">
              <StatusTag status={currentDevice.status} />
            </span>
            <button
              type="button"
              className="device-detail-close-btn"
              onClick={onClose}
              aria-label="Close modal"
              title="Close"
            >
              <CloseOutlined style={{ fontSize: 14 }} />
            </button>
          </div>
        </div>
      }
    >
      <Tabs
        className="device-detail-tabs"
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'details',
            label: (
              <span>
                <FileTextOutlined style={{ marginRight: 6 }} />
                <span className="device-detail-tab-full">Asset Specs &amp; Details</span>
                <span className="device-detail-tab-short">Specs &amp; Details</span>
              </span>
            ),
            children: (
              <div className="device-detail-specs-stack">
                {/* Device Image Banner if available */}
                {currentDevice.image_url && (
                  <div className="device-detail-image-wrap">
                    <img
                      src={currentDevice.image_url}
                      alt={currentDevice.name}
                      referrerPolicy="no-referrer"
                      style={{ width: '100%', height: 180, objectFit: 'cover', display: 'block' }}
                      onError={(e) => {
                        e.target.parentElement.style.display = 'none';
                      }}
                    />
                  </div>
                )}

                {/* Barcode & Serial Identifiers Section */}
                <div className="device-detail-id-card">
                  <div className="device-detail-id-heading">
                    <BarcodeOutlined style={{ color: '#3B82F6' }} />
                    <span>Asset Identifiers &amp; Barcode</span>
                  </div>

                  <div className="device-detail-id-grid">
                    {/* Barcode Block */}
                    <div className="device-detail-id-box device-detail-id-box--barcode">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span className="device-detail-id-label">
                          Barcode Number
                        </span>
                        {currentDevice.barcode && (
                          <Button
                            type="text"
                            size="small"
                            icon={<CopyOutlined />}
                            onClick={copyBarcode}
                            className="device-detail-copy-btn"
                          >
                            Copy
                          </Button>
                        )}
                      </div>

                      {currentDevice.barcode ? (
                        <div>
                          <div className="device-detail-barcode-strip" title={currentDevice.barcode}>
                            {[2, 1, 3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 2, 4, 1, 2, 3, 1, 2, 1].map((w, i) => (
                              <div
                                key={i}
                                className={i % 2 === 0 ? 'device-detail-barcode-bar-dark' : undefined}
                                style={{ width: w }}
                              />
                            ))}
                          </div>
                          <Text code copyable={false} className="device-detail-barcode-text">
                            {currentDevice.barcode}
                          </Text>
                        </div>
                      ) : (
                        <Text type="secondary" style={{ fontSize: 12, fontStyle: 'italic' }}>
                          No barcode registered
                        </Text>
                      )}
                    </div>

                    {/* Serial Number Block */}
                    <div className="device-detail-id-box">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span className="device-detail-id-label">
                          Serial Number (SN)
                        </span>
                        {currentDevice.serial_number && (
                          <Button
                            type="text"
                            size="small"
                            icon={<CopyOutlined />}
                            onClick={copySerial}
                            className="device-detail-copy-btn"
                          >
                            Copy
                          </Button>
                        )}
                      </div>
                      <div style={{ padding: '8px 0' }}>
                        <Text code className="device-detail-serial-text">
                          {currentDevice.serial_number}
                        </Text>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Technical Specifications & Notes Section */}
                <div>
                  <div className="device-detail-section-title">
                    <FileTextOutlined style={{ color: '#3B82F6' }} />
                    <span>Technical Specifications &amp; Notes</span>
                  </div>

                  <div className="device-detail-specs-box">
                    {currentDevice.specs ? (
                      <Paragraph className="device-detail-specs-text">
                        {currentDevice.specs}
                      </Paragraph>
                    ) : (
                      <div className="device-detail-specs-empty">
                        No technical specifications or notes recorded for this hardware item.
                      </div>
                    )}
                  </div>
                </div>

                {/* Optional Accessories Section */}
                <div>
                  <div className="device-detail-section-title">
                    <AppstoreAddOutlined style={{ color: '#3B82F6' }} />
                    <span>Optional Accessories</span>
                  </div>
                  <div className="device-detail-accessories-box">
                    {accessories.length > 0 ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {accessories.map((acc) => (
                          <Tag key={acc} color="geekblue" className="device-detail-accessory-tag" style={{ margin: 0, borderRadius: 6, fontWeight: 500 }}>
                            {acc}
                          </Tag>
                        ))}
                      </div>
                    ) : (
                      <Text type="secondary" style={{ fontSize: 12, fontStyle: 'italic' }}>
                        No optional accessories listed for this device.
                      </Text>
                    )}
                  </div>
                </div>

                {/* Hardware Details Table */}
                <Descriptions className="device-detail-descriptions" bordered size="small" column={1}>
                  <Descriptions.Item label="Category">
                    <Tag color="blue">{currentDevice.category || 'General'}</Tag>
                  </Descriptions.Item>

                  {isStaff && (
                    <Descriptions.Item label="Overall Return Rating">
                      {currentDevice.avg_rating ? (
                        <Space align="center">
                          <Rate disabled allowHalf value={Number(currentDevice.avg_rating)} style={{ fontSize: 14 }} />
                          <Tag color="gold" style={{ fontWeight: 700 }}>{currentDevice.avg_rating} / 5 ({currentDevice.rating_count} rating{currentDevice.rating_count === 1 ? '' : 's'})</Tag>
                        </Space>
                      ) : (
                        <Text type="secondary" style={{ fontSize: 12, fontStyle: 'italic' }}>
                          Not rated yet (rated after device is returned)
                        </Text>
                      )}
                    </Descriptions.Item>
                  )}

                  <Descriptions.Item label="Allocation Mode">
                    {currentDevice.is_loanable ? (
                      <Tag color="cyan">Portable Loan Pool (Available for student/staff checkout)</Tag>
                    ) : (
                      <Tag color="purple">Fixed In Lab / Room (Dedicated Facility Equipment)</Tag>
                    )}
                  </Descriptions.Item>

                  {currentDevice.location_name && (
                    <Descriptions.Item label="Assigned Location">
                      <span className="device-detail-location-text">
                        <EnvironmentOutlined style={{ marginRight: 6, color: '#3B82F6' }} />
                        {currentDevice.location_name}
                        {currentDevice.location_code ? ` (${currentDevice.location_code})` : ''}
                        {currentDevice.location_floor ? ` — ${currentDevice.location_floor?.startsWith('Blok') ? currentDevice.location_floor : `Floor ${currentDevice.location_floor}`}` : ''}
                      </span>
                    </Descriptions.Item>
                  )}

                  <Descriptions.Item label="Operational Status">
                    <StatusTag status={currentDevice.status} />
                  </Descriptions.Item>
                </Descriptions>
              </div>
            ),
          },
          ...(isStaff
            ? [
                {
                  key: 'history',
                  label: (
                    <span>
                      <HistoryOutlined style={{ marginRight: 6 }} />
                      <span className="device-detail-tab-full">Borrowing History ({totalBorrowed})</span>
                      <span className="device-detail-tab-short">History ({totalBorrowed})</span>
                    </span>
                  ),
                  children: (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div className="device-detail-history-toolbar">
                        <span className="device-detail-history-count">
                          {totalBorrowed} approved record{totalBorrowed === 1 ? '' : 's'}
                        </span>
                        <Button
                          className="device-detail-print-btn"
                          icon={<PrinterOutlined />}
                          onClick={printBorrowingHistory}
                          disabled={loadingDetails || totalBorrowed === 0}
                        >
                          Print History
                        </Button>
                      </div>

                      <div ref={historyPrintRef}>
                        {loadingDetails && showHistorySkeleton ? (
                          <div aria-busy="true" aria-label="Loading borrowing history"><SkeletonTable rows={5} columns={5} /></div>
                        ) : totalBorrowed === 0 ? (
                          <div className="device-detail-history-empty">
                            <Empty description="No approved borrowing history for this device." />
                          </div>
                        ) : (
                          <div className="device-detail-history-table-wrap">
                            <Table
                              columns={historyColumns}
                              dataSource={approvedLoanHistory}
                              rowKey="loan_id"
                              size="small"
                              pagination={{ pageSize: 20, hideOnSinglePage: true, showSizeChanger: false }}
                              scroll={{ x: 'max-content' }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ),
                },
              ]
            : []),
        ]}
      />
    </Modal>
  );
}
