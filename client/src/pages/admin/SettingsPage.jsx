import { useState, useEffect } from 'react';
import { Card, Form, InputNumber, Switch, Button, Typography, message, Row, Col } from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import PageHeader from '../../components/PageHeader';
import ReuiTimeField from '../../components/ReuiTimeField';
import useDelayedLoading from '../../hooks/useDelayedLoading';
import { Skeleton, SkeletonPageHeader } from '../../components/ui/skeleton';

const { Text, Paragraph } = Typography;

export default function SettingsPage() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  async function fetchSettings() {
    setLoading(true);
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      if (data.success && data.settings) {
        const s = data.settings;
        form.setFieldsValue({
          device_booking_requires_approval: s.device_booking_requires_approval === 'true',
          operating_hours_start: s.operating_hours_start || '08:00',
          operating_hours_end: s.operating_hours_end || '20:00',
          max_booking_duration_hours: parseInt(s.max_booking_duration_hours || '4', 10),
        });
      }
    } catch (err) {
      console.error(err);
      message.error('Failed to load system settings');
    } finally {
      setLoading(false);
    }
  }

  async function handleFinish(values) {
    setSaving(true);
    try {
      const payload = {
        settings: {
          device_booking_requires_approval: String(values.device_booking_requires_approval),
          operating_hours_start: values.operating_hours_start,
          operating_hours_end: values.operating_hours_end,
          max_booking_duration_hours: String(values.max_booking_duration_hours),
        },
      };

      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings');

      message.success('System configuration updated successfully');
    } catch (err) {
      message.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading && showSkeleton) {
    return <div className="fms-skeleton-settings-page" aria-busy="true" aria-label="Loading settings"><SkeletonPageHeader /><div className="fms-skeleton-card"><Skeleton className="fms-skeleton-title" /><Skeleton style={{ height: 38 }} /><Skeleton style={{ height: 38 }} /><Skeleton style={{ height: 38 }} /><Skeleton style={{ width: 96, height: 36 }} /></div></div>;
  }
  if (loading) return <div className="fms-loading-reserved-space" aria-busy="true" />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 800 }}>
      <PageHeader
        title="Faculty System Configuration"
        subtitle="Manage facility operational hours, reservation limits, and equipment checkout policies"
      />

      <Card bordered={false}>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          requiredMark="optional"
        >
          <div style={{ marginBottom: 24, padding: 16, background: 'var(--staff-surface-subtle, #F8FAFC)', borderRadius: 8, border: '1px solid var(--staff-border, rgba(15, 23, 42, 0.08))' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                <Text strong style={{ fontSize: 14 }}>
                  Equipment Loans Require Technician Approval
                </Text>
                <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                  When enabled, all hardware loan requests must be approved by counter technicians before handover.
                </div>
              </div>
              <Form.Item name="device_booking_requires_approval" valuePropName="checked" noStyle>
                <Switch />
              </Form.Item>
            </div>
          </div>

          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="operating_hours_start"
                rules={[{ required: true }]}
              >
                <ReuiTimeField label="Daily Facility Opening Time" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="operating_hours_end"
                rules={[{ required: true }]}
              >
                <ReuiTimeField label="Daily Facility Closing Time" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="max_booking_duration_hours"
            label="Maximum Single Slot Reservation Duration (Hours)"
            rules={[{ required: true }]}
            extra="Limits the continuous duration a student or lecturer may reserve a laboratory per session."
          >
            <InputNumber min={1} max={12} style={{ width: '100%' }} suffix="Hours" />
          </Form.Item>

          <Form.Item style={{ marginTop: 24, marginBottom: 0 }}>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              className="w-full sm:w-auto"
              icon={<SaveOutlined />}
              loading={saving}
              style={{ fontWeight: 600 }}
            >
              Save System Configuration
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
}
