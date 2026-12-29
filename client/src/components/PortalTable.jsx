import { useEffect, useState } from 'react';
import { Table } from 'antd';

export const TABLE_PAGE_SIZE = 20;

export default function PortalTable({ pagination, dataSource = [], ...props }) {
  const config = pagination && typeof pagination === 'object' ? pagination : {};
  const [size, setSize] = useState(config.pageSize || TABLE_PAGE_SIZE);
  const pageSize = size;
  const total = config.total ?? dataSource.length;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const [page, setPage] = useState(config.defaultCurrent || 1);
  const current = Math.min(config.current ?? page, lastPage);
  useEffect(() => {
    setPage((previous) => Math.min(previous, lastPage));
  }, [lastPage]);
  const controls = total > pageSize ? {
    ...config,
    pageSize,
    current,
    total,
    hideOnSinglePage: true,
    onChange: (next, size) => {
      setPage(next);
      setSize(size);
      config.onChange?.(next, size);
    },
  } : false;
  return <Table {...props} dataSource={dataSource} pagination={controls} />;
}
