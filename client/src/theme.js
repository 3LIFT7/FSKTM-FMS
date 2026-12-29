import { theme as antdTheme } from 'antd';

export const theme = {
  token: {
    colorPrimary: '#203F91',
    colorText: '#15213A',
    colorTextSecondary: '#52627A',
    colorBgLayout: '#F5F7FB',
    colorBorder: '#D9E0EA',
    colorSuccess: '#16A34A', // Available, Resolved
    colorWarning: '#F59E0B', // Maintenance, In Progress
    colorError: '#DC2626',   // Broken, Open
    colorInfo: '#2563EB',    // Booked
    borderRadius: 8,
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize: 14,
  },
  components: {
    Layout: {
      siderBg: '#152A61',
      headerBg: '#FFFFFF',
    },
    Menu: {
      darkItemBg: '#152A61',
      darkItemSelectedBg: '#203F91',
      darkItemHoverBg: 'rgba(255,255,255,0.09)',
    },
    Table: {
      headerBg: '#FFFFFF',
      cellPaddingBlock: 10,
      cellPaddingInline: 12,
    },
    Card: {
      paddingLG: 20,
    },
    Button: {
      controlHeight: 36,
      borderRadius: 8,
    },
    Modal: {
      borderRadiusLG: 12,
    },
  },
};

export const staffDarkTheme = {
  algorithm: antdTheme.darkAlgorithm,
  token: {
    colorPrimary: '#60A5FA',
    colorText: '#F1F5F9',
    colorTextSecondary: '#94A3B8',
    colorTextTertiary: '#64748B',
    colorBgBase: '#090D16',
    colorBgLayout: '#090D16',
    colorBgContainer: '#111827',
    colorBgElevated: '#192236',
    colorBorder: 'rgba(255, 255, 255, 0.08)',
    colorBorderSecondary: 'rgba(255, 255, 255, 0.08)',
    colorFillAlter: '#192236',
    colorSuccess: '#34D399',
    colorWarning: '#FBBF24',
    colorError: '#FB7185',
    colorInfo: '#60A5FA',
    borderRadius: 10,
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize: 14,
  },
  components: {
    Layout: {
      siderBg: '#0B101B',
      headerBg: '#111827',
      bodyBg: '#090D16',
    },
    Menu: {
      darkItemBg: '#0B101B',
      darkItemSelectedBg: 'rgba(96, 165, 250, 0.14)',
      darkItemHoverBg: 'rgba(255, 255, 255, 0.05)',
      darkItemColor: '#94A3B8',
      darkItemSelectedColor: '#F1F5F9',
    },
    Table: {
      headerBg: '#192236',
      headerColor: '#94A3B8',
      rowHoverBg: '#192236',
      borderColor: 'rgba(255, 255, 255, 0.08)',
      cellPaddingBlock: 10,
      cellPaddingInline: 12,
    },
    Card: {
      colorBgContainer: '#111827',
      colorBorderSecondary: 'rgba(255, 255, 255, 0.08)',
      paddingLG: 20,
    },
    Button: {
      controlHeight: 36,
      borderRadius: 8,
    },
    Modal: {
      contentBg: '#111827',
      headerBg: '#111827',
      footerBg: '#111827',
      borderRadiusLG: 12,
    },
    Drawer: {
      colorBgElevated: '#111827',
    },
    Input: {
      colorBgContainer: '#192236',
      colorBorder: 'rgba(255, 255, 255, 0.12)',
    },
    Select: {
      colorBgContainer: '#192236',
      colorBgElevated: '#1E293B',
      colorBorder: 'rgba(255, 255, 255, 0.12)',
      optionSelectedBg: 'rgba(96, 165, 250, 0.16)',
    },
    DatePicker: {
      colorBgContainer: '#192236',
      colorBgElevated: '#1E293B',
      colorBorder: 'rgba(255, 255, 255, 0.12)',
    },
    Descriptions: {
      labelBg: '#192236',
      colorSplit: 'rgba(255, 255, 255, 0.08)',
    },
  },
};
