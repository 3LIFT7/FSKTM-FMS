import { cn } from "@/lib/utils"
import "./skeleton.css"

function Skeleton({ className, ...props }) {
  return <div aria-hidden="true" className={cn("fms-skeleton", className)} {...props} />
}

function SkeletonText({ className, lines = 1, ...props }) {
  return (
    <div className={cn("fms-skeleton-text", className)} aria-hidden="true" {...props}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className={cn("fms-skeleton-line", index === lines - 1 && lines > 1 && "fms-skeleton-line-short")} />
      ))}
    </div>
  )
}

function SkeletonAvatar({ size = 40, className, style, ...props }) {
  return <Skeleton className={cn("fms-skeleton-avatar", className)} style={{ width: size, height: size, ...style }} {...props} />
}

function SkeletonImage({ className, ...props }) {
  return <Skeleton className={cn("fms-skeleton-image", className)} {...props} />
}

function SkeletonButton({ className, ...props }) {
  return <Skeleton className={cn("fms-skeleton-button", className)} {...props} />
}

function SkeletonCard({ className, children, ...props }) {
  return (
    <div className={cn("fms-skeleton-card", className)} aria-hidden="true" {...props}>
      {children || <><Skeleton className="fms-skeleton-title" /><SkeletonText lines={2} /></>}
    </div>
  )
}

function SkeletonDashboardCard({ className, ...props }) {
  return (
    <SkeletonCard className={cn("fms-skeleton-dashboard-card", className)} {...props}>
      <Skeleton className="fms-skeleton-label" />
      <Skeleton className="fms-skeleton-metric" />
      <Skeleton className="fms-skeleton-footnote" />
    </SkeletonCard>
  )
}

function SkeletonPageHeader({ className, ...props }) {
  return (
    <div className={cn("fms-skeleton-page-header", className)} aria-hidden="true" {...props}>
      <div><Skeleton className="fms-skeleton-heading" /><Skeleton className="fms-skeleton-subheading" /></div>
      <SkeletonButton className="fms-skeleton-header-action" />
    </div>
  )
}

function SkeletonTable({ rows = 5, columns = 5, className, ...props }) {
  return (
    <div
      className={cn("fms-skeleton-table", className)}
      style={{ "--skeleton-columns": columns, ...props.style }}
      aria-hidden="true"
    >
      <div className="fms-skeleton-table-row fms-skeleton-table-heading">
        {Array.from({ length: columns }, (_, index) => <Skeleton key={index} className="fms-skeleton-table-cell" />)}
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <div className="fms-skeleton-table-row" key={row}>
          {Array.from({ length: columns }, (_, column) => (
            <Skeleton key={column} className={cn("fms-skeleton-table-cell", column === columns - 1 && "fms-skeleton-table-cell-short")} />
          ))}
        </div>
      ))}
    </div>
  )
}

function SkeletonDashboard({ className }) {
  return (
    <div className={cn("fms-skeleton-dashboard", className)} aria-busy="true" aria-label="Loading dashboard">
      <SkeletonPageHeader />
      <div className="fms-skeleton-dashboard-stats">
        {Array.from({ length: 4 }, (_, index) => <SkeletonDashboardCard key={index} />)}
      </div>
      <div className="fms-skeleton-dashboard-panels">
        <SkeletonCard className="fms-skeleton-chart"><Skeleton className="fms-skeleton-title" /><SkeletonImage /></SkeletonCard>
        <SkeletonCard className="fms-skeleton-chart"><Skeleton className="fms-skeleton-title" /><SkeletonImage /></SkeletonCard>
      </div>
      <SkeletonCard><Skeleton className="fms-skeleton-title" /><SkeletonTable rows={4} columns={4} /></SkeletonCard>
    </div>
  )
}

function SkeletonTableIndicator({ rows = 5, columns = 5 }) {
  return <div className="fms-skeleton-table-indicator"><SkeletonTable rows={rows} columns={columns} /></div>
}

function skeletonTableLoading(isLoading, rows = 5, columns = 5) {
  return isLoading ? { indicator: <SkeletonTableIndicator rows={rows} columns={columns} /> } : false
}

export {
  Skeleton,
  SkeletonText,
  SkeletonAvatar,
  SkeletonImage,
  SkeletonButton,
  SkeletonCard,
  SkeletonDashboardCard,
  SkeletonPageHeader,
  SkeletonTable,
  SkeletonDashboard,
  SkeletonTableIndicator,
  skeletonTableLoading,
}
