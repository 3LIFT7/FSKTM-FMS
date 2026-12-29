
import { Typography, Space } from 'antd';

const { Title, Paragraph } = Typography;

export default function PageHeader({ title, subtitle, extra, icon, tag }) {
  return (
    <div className="fms-page-header flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      <div className="flex items-start gap-3 min-w-0">
        {icon && (
          <div
            className="p-2.5 rounded-lg text-xl flex items-center justify-center shrink-0"
            style={{
              background: 'var(--staff-accent-bg, #EFF6FF)',
              color: 'var(--staff-accent, #1E3A8A)',
            }}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Title level={3} style={{ margin: 0, fontWeight: 500, fontSize: 'clamp(20px, 3vw, 28px)', lineHeight: 1.15, letterSpacing: '-0.02em', wordBreak: 'break-word' }}>
              {title}
            </Title>
            {tag}
          </div>
          {subtitle && (
            <Paragraph type="secondary" style={{ margin: '6px 0 0 0', fontSize: 13.5, lineHeight: 1.45 }}>
              {subtitle}
            </Paragraph>
          )}
        </div>
      </div>
      {extra && <div className="fms-page-header-actions"><Space wrap>{extra}</Space></div>}
    </div>
  );
}
