import Table, { TABLE_PAGE_SIZE } from './PortalTable';
import { Children, cloneElement, isValidElement, useEffect, useMemo, useState } from 'react';
import { Button, Empty, Pagination, Select, Skeleton } from 'antd';
import { EditOutlined, EyeOutlined, MoreOutlined, DeleteOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import './ResponsiveTable.css';

const actionColumn = (column) => /^(actions?|staff action|counter actions)$/i.test(String(column.title)) || /^(actions?|action)$/i.test(String(column.key));
const statusColumn = (column) => /status|resolution/i.test(String(column.title));
const labelText = (node) => typeof node === 'string' || typeof node === 'number'
  ? String(node)
  : isValidElement(node) ? Children.toArray(node.props.children).map(labelText).join(' ').trim() : '';

function compactActions(node, parentLabel = '') {
  return Children.map(node, (child) => {
    if (!isValidElement(child)) return child;
    if (child.type === Button) {
      const label = child.props['aria-label'] || child.props.title || labelText(child.props.children) || parentLabel || 'Action';
      const icon = child.props.icon || (/delete|cancel/i.test(label) ? <DeleteOutlined />
        : /edit|update/i.test(label) ? <EditOutlined /> : /view|detail/i.test(label) ? <EyeOutlined />
          : /approve/i.test(label) ? <CheckOutlined /> : /reject/i.test(label) ? <CloseOutlined /> : <MoreOutlined />);
      return cloneElement(child, { icon, 'aria-label': label, title: label, className: `${child.props.className || ''} mobile-table-action` }, null);
    }
    return child.props.children ? cloneElement(child, {}, compactActions(child.props.children, typeof child.props.title === 'string' ? child.props.title : parentLabel)) : child;
  });
}

function valueFor(column, record, index) {
  const path = column.dataIndex;
  const value = Array.isArray(path) ? path.reduce((item, part) => item?.[part], record) : record?.[path];
  const rendered = column.render ? column.render(value, record, index) : value;
  if (rendered && typeof rendered === 'object' && !isValidElement(rendered) && 'children' in rendered) return rendered.children;
  return rendered ?? '—';
}

function hasRenderedContent(node) {
  if (node == null || node === false || node === '') return false;
  if (Array.isArray(node)) return node.some(hasRenderedContent);
  if (isValidElement(node)) {
    if (node.type === Button) return true;
    return hasRenderedContent(node.props.children);
  }
  return true;
}

export default function ResponsiveTable(props) {
  const { columns = [], dataSource = [], rowKey = 'key', pagination = {}, loading, locale, expandable, onRow, className = '' } = props;
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches);
  const [page, setPage] = useState(1);
  const size = pagination?.pageSize || TABLE_PAGE_SIZE;
  const sortable = columns.filter((column) => typeof column.sorter === 'function');
  const [sortKey, setSortKey] = useState(null);
  const [descending, setDescending] = useState(true);
  const [expanded, setExpanded] = useState(null);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setPhone(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => { setPage((previous) => Math.min(previous, Math.max(1, Math.ceil(dataSource.length / size)))); }, [dataSource.length, size]);
  const sorted = useMemo(() => {
    const column = sortKey != null ? sortable.find((item) => (item.key ?? item.dataIndex) === sortKey)
      : sortable.find((item) => item.defaultSortOrder);
    if (!column) return dataSource;
    const desc = sortKey != null ? descending : column.defaultSortOrder === 'descend';
    return [...dataSource].sort((a, b) => (desc ? -1 : 1) * column.sorter(a, b));
  }, [dataSource, columns, sortKey, descending]);
  const pageSize = size;
  const current = Math.min(page, Math.max(1, Math.ceil(sorted.length / pageSize)));
  const visible = sorted.slice((current - 1) * pageSize, current * pageSize);
  const keyFor = (record, index) => typeof rowKey === 'function' ? rowKey(record, index) : record[rowKey] ?? index;
  const titleColumn = columns.find((column) => !actionColumn(column) && !statusColumn(column));
  const status = columns.find(statusColumn);
  const details = columns.filter((column) => column !== titleColumn && column !== status && !actionColumn(column));
  const actions = columns.filter(actionColumn);
  const busy = typeof loading === 'object' ? loading?.spinning !== false : loading;

  return (
    <>
      <div className="responsive-table-desktop"><Table {...props} /></div>
      {phone && <div className={`responsive-table-mobile${className ? ` ${className}` : ''}`}>
        {sortable.length > 0 && <div className="mobile-table-sort">
          <Select aria-label="Sort by" value={sortKey ?? (sortable.find((item) => item.defaultSortOrder)?.key ?? sortable[0].key ?? sortable[0].dataIndex)}
            options={sortable.map((column) => ({ value: column.key ?? column.dataIndex, label: column.title }))}
            onChange={(key) => { setSortKey(key); setPage(1); }} />
          <Button onClick={() => {
            const next = sortKey == null ? sortable.find((item) => item.defaultSortOrder)?.defaultSortOrder !== 'descend' : !descending;
            setSortKey(sortKey ?? sortable.find((item) => item.defaultSortOrder)?.key ?? sortable[0].key ?? sortable[0].dataIndex);
            setDescending(next);
            setPage(1);
          }} aria-label="Reverse sort order" title="Reverse sort order">{(sortKey == null ? sortable.find((item) => item.defaultSortOrder)?.defaultSortOrder === 'descend' : descending) ? '↓' : '↑'}</Button>
        </div>}
        {busy ? <Skeleton active paragraph={{ rows: 4 }} /> : !visible.length
          ? locale?.emptyText ?? <Empty />
          : visible.map((record, index) => {
            const absoluteIndex = (current - 1) * pageSize + index;
            const key = keyFor(record, absoluteIndex);
            const rowProps = onRow?.(record, absoluteIndex);
            const renderedActions = actions
              .map((column, i) => ({ key: column.key ?? i, node: valueFor(column, record, absoluteIndex) }))
              .filter(({ node }) => hasRenderedContent(node));
            const showRowClickAction = Boolean(rowProps?.onClick) && renderedActions.length === 0;
            const hasFooterActions = showRowClickAction || renderedActions.length > 0;
            return <article className="mobile-table-row" key={key}>
              <div className="mobile-table-top">
                <div className="mobile-table-title">{titleColumn && valueFor(titleColumn, record, absoluteIndex)}</div>
                {(status || expandable?.expandedRowRender) && (
                  <div className="mobile-table-header-right">
                    {status && <div className="mobile-table-status">{valueFor(status, record, absoluteIndex)}</div>}
                    {expandable?.expandedRowRender && (
                      <Button
                        type="text"
                        size="small"
                        icon={<MoreOutlined />}
                        title="Toggle details"
                        aria-label="Toggle details"
                        aria-expanded={expanded === key}
                        className="mobile-table-action mobile-table-expand-btn"
                        onClick={() => setExpanded(expanded === key ? null : key)}
                      />
                    )}
                  </div>
                )}
              </div>
              <div className="mobile-table-meta">
                {details.map((column, i) => <div key={column.key ?? column.dataIndex ?? i}>
                  <div className="mobile-table-label">{column.title}</div>
                  <div>{valueFor(column, record, absoluteIndex)}</div>
                </div>)}
              </div>
              {hasFooterActions && <div className="mobile-table-actions">
                {showRowClickAction && <Button icon={<EyeOutlined />} title="View details" aria-label="View details" className="mobile-table-action" onClick={(event) => rowProps.onClick(event)} />}
                {renderedActions.map(({ key: actionKey, node }) => <span key={actionKey}>{compactActions(node)}</span>)}
              </div>}
              {expanded === key && expandable?.expandedRowRender?.(record, absoluteIndex, 0, true)}
            </article>;
          })}
        {sorted.length > pageSize && <Pagination className="mobile-table-pagination" size="small" current={current} pageSize={pageSize}
          total={sorted.length} showSizeChanger={false} showLessItems onChange={(next, nextSize) => { setPage(next); }} />}
      </div>}
    </>
  );
}
