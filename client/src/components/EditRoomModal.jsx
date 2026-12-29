import Table from './PortalTable';
import { useState, useEffect } from 'react';
import { Modal, Form, Input, InputNumber, Select, Button, Alert, Typography, message } from 'antd';
import { AppstoreOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import StatusTag from './StatusTag';
import ImageInputPreview from './ImageInputPreview';
import { SkeletonText } from './ui/skeleton';

const { Text } = Typography;

export default function EditRoomModal({ isOpen, onClose, location, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [assignedDevices, setAssignedDevices] = useState([]);
  const [allInventoryDevices, setAllInventoryDevices] = useState([]);
  const [selectedDeviceToAssign, setSelectedDeviceToAssign] = useState(undefined);
  const [loadingInventory, setLoadingInventory] = useState(false);
  const [inventoryError, setInventoryError] = useState('');

  useEffect(() => {
    if (isOpen && location) {
      setError('');
      fetchInventory();
      fetchRoomFullDevices();

      form.setFieldsValue({
        name: location.name,
        code: location.code,
        floor: location.floor,
        capacity: location.capacity || 30,
        category: location.category || 'Computer Lab',
        description: location.description || '',
        image_url: location.image_url || '',
        status: location.status || 'available',
      });
    }
  }, [isOpen, location, form]);

  async function fetchRoomFullDevices() {
    try {
      const res = await fetch(`/api/locations/${location.location_id}`);
      const data = await res.json();
      if (data.success && data.location?.devices) {
        setAssignedDevices(data.location.devices);
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function fetchInventory() {
    setLoadingInventory(true);
    setInventoryError('');
    try {
      const res = await fetch('/api/devices', { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load hardware inventory.');
      setAllInventoryDevices(Array.isArray(data.devices) ? data.devices : []);
    } catch (err) {
      console.error(err);
      setInventoryError(err.message || 'Failed to load hardware inventory.');
    } finally {
      setLoadingInventory(false);
    }
  }

  function handleAssignDevice() {
    if (!selectedDeviceToAssign) {
      message.warning('Select an unassigned hardware item first.');
      return;
    }
    const dev = allInventoryDevices.find(d => String(d.device_id) === String(selectedDeviceToAssign));
    if (!dev) {
      message.error('That hardware item is no longer available. Refresh the facility editor and try again.');
      fetchInventory();
      return;
    }

    if (!assignedDevices.some(d => String(d.device_id) === String(dev.device_id))) {
      setAssignedDevices(prev => [...prev, dev]);
      message.success('Item added. Click Save Facility Changes to apply the assignment.');
    }
    setSelectedDeviceToAssign(undefined);
  }

  function handleRemoveDevice(deviceId) {
    setAssignedDevices(prev => prev.filter(d => d.device_id !== deviceId));
  }

  const handleFinish = async (values) => {
    setSaving(true);
    setError('');

    try {
      const res = await fetch(`/api/locations/${location.location_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          ...values,
          device_ids: assignedDevices.map(d => d.device_id),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update room details');

      message.success('Facility details updated successfully');
      if (onSaved) onSaved(data.location);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deviceColumns = [
    {
      title: 'Device',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Identifiers',
      key: 'identifiers',
      render: (_, r) => (
        <div>
          <div><Text code>{r.serial_number}</Text></div>
          {r.barcode && <div style={{ fontSize: 11, color: '#0369A1', marginTop: 2 }}>Barcode: {r.barcode}</div>}
        </div>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => <StatusTag status={status} />,
    },
    {
      title: 'Action',
      key: 'action',
      render: (_, record) => (
        <Button
          size="small"
          danger
          type="text"
          icon={<DeleteOutlined />}
          onClick={() => handleRemoveDevice(record.device_id)}
        />
      ),
    },
  ];

  return (
    <Modal
      className="facility-edit-modal"
      open={isOpen}
      onCancel={onClose}
      footer={null}
      destroyOnClose
      centered
      width={680}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <AppstoreOutlined style={{ color: '#1E3A8A' }} />
          <span>Edit Facility — {location?.name}</span>
        </div>
      }
    >
      <div style={{ marginTop: 12 }}>
        {error && (
          <Alert
            type="error"
            message={error}
            showIcon
            closable
            onClose={() => setError('')}
            style={{ marginBottom: 16 }}
          />
        )}

        <Form form={form} layout="vertical" onFinish={handleFinish} requiredMark="optional">
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
            <Form.Item name="name" label="Facility / Room Name" rules={[{ required: true }]}>
              <Input />
            </Form.Item>

            <Form.Item name="code" label="Room Code" rules={[{ required: true }]}>
              <Input style={{ textTransform: 'uppercase' }} />
            </Form.Item>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
            <Form.Item name="floor" label="Floor Level" rules={[{ required: true }]}>
              <Select>
                <Select.Option value="Ground">Ground Floor</Select.Option>
                <Select.Option value="First">First Floor</Select.Option>
                <Select.Option value="Second">Second Floor</Select.Option>
                <Select.Option value="Third">Third Floor</Select.Option>
                <Select.Option value="Blok B8">Blok B8</Select.Option>
                <Select.Option value="Blok C12">Blok C12</Select.Option>
                <Select.Option value="Blok L Perpustakaan">Blok L Perpustakaan</Select.Option>
              </Select>
            </Form.Item>

            <Form.Item name="capacity" label="Seat Capacity" rules={[{ required: true }]}>
              <InputNumber min={1} max={500} style={{ width: '100%' }} />
            </Form.Item>

            <Form.Item name="status" label="Operational Status" rules={[{ required: true }]}>
              <Select>
                <Select.Option value="available">Available</Select.Option>
                <Select.Option value="maintenance">Maintenance</Select.Option>
              </Select>
            </Form.Item>
          </div>

          <Form.Item name="category" label="Category">
            <Select>
              <Select.Option value="Computer Lab">Computer Lab</Select.Option>
              <Select.Option value="Classroom">Classroom</Select.Option>
              <Select.Option value="Auditorium">Auditorium</Select.Option>
              <Select.Option value="Research Lab">Research Lab</Select.Option>
              <Select.Option value="Meeting Room">Meeting Room</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item name="description" label="Facility Description & Facilities">
            <Input.TextArea rows={2} />
          </Form.Item>

          <ImageInputPreview
            form={form}
            fieldName="image_url"
            label="Facility Display Image URL"
            extra="Provide an image URL or click 'Upload File' to select a photo from your computer."
            saveReminder="Click 'Save Facility Changes' below to apply this image to the facility."
          />

          {/* Assigned In-Room Equipment Section */}
          <div style={{ marginTop: 20, marginBottom: 20 }}>
            <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
              Assigned In-Room Equipment ({assignedDevices.length})
            </Text>

            <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
              <Select
                placeholder="Assign hardware item from inventory"
                style={{ flex: 1 }}
                value={selectedDeviceToAssign}
                onChange={setSelectedDeviceToAssign}
                disabled={loadingInventory || Boolean(inventoryError)}
                notFoundContent={inventoryError || (loadingInventory ? <div style={{ width: 220, padding: 10 }}><SkeletonText lines={2} /></div> : 'No unassigned hardware available')}
                showSearch
                filterOption={(input, opt) => (opt?.label ?? '').toLowerCase().includes(input.toLowerCase())}
                options={allInventoryDevices
                  .filter(d => (d.location_id === null || d.location_id === undefined) && !assignedDevices.some(ad => String(ad.device_id) === String(d.device_id)))
                  .map(d => ({
                    value: String(d.device_id),
                    label: `${d.name} (${d.serial_number}${d.barcode ? ` • ${d.barcode}` : ''})`,
                  }))}
              />
              <Button htmlType="button" icon={<PlusOutlined />} onClick={handleAssignDevice} disabled={loadingInventory || Boolean(inventoryError)}>
                Assign Item
              </Button>
            </div>
            {inventoryError && (
              <Alert
                type="error"
                showIcon
                message={inventoryError}
                action={<Button size="small" onClick={fetchInventory}>Retry</Button>}
                style={{ marginBottom: 12 }}
              />
            )}

            <Table
              dataSource={assignedDevices}
              columns={deviceColumns}
              rowKey="device_id"
              size="small"
              pagination={false}
              locale={{ emptyText: 'No dedicated equipment assigned to this facility' }}
            />
          </div>

          <Form.Item style={{ marginBottom: 0, marginTop: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <Button onClick={onClose}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={saving} style={{ fontWeight: 600 }}>
                Save Facility Changes
              </Button>
            </div>
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}
