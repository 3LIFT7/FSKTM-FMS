import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { renderToStaticMarkup } from 'react-dom/server';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const clientRoot = fileURLToPath(new URL('../', import.meta.url));
let vite;
let GoogleColorIcon;
let PageHeader;
let StatusTag;
let ClassroomQRPlacard;
let shouldUseStaffLayout;
let getLoginPath;
let getUnauthorizedDestination;
let isAuthorizedRole;
let AuthProvider;
let AppRoutes;
let RootRedirect;
let MyActivity;
let StaffLogin;
let DeviceCatalog;
let StudentDashboard;
let SettingsPage;
let UsersManage;
let AcademicLogin;
let LabUsageLogs;
let RoomsControl;
let StaffDashboard;
let WeeklyTimetable;
let IssueList;
let InteractiveFloorMap;
let NewIssueModal;
let BorrowDeviceModal;
let RoomDetailModal;
let NotificationBell;
let BookRoomModal;
let LecturerDashboard;
let Reports;
let CalendarView;
let to24HourTime;
let from24HourTime;
let layoutMenus;
let EditRoomModal;
let getPlacardFloorOptions;
let filterPlacardLocations;
let ScheduleImport;
let ForgotPasswordModal;
let getStaffMenuItems;

before(async () => {
  vite = await createServer({
    root: clientRoot,
    configFile: path.join(clientRoot, 'vite.config.js'),
    appType: 'custom',
    server: { middlewareMode: true },
  });
  [GoogleColorIcon, PageHeader, StatusTag, ClassroomQRPlacard, shouldUseStaffLayout, getLoginPath,
    getUnauthorizedDestination, isAuthorizedRole, AuthProvider, AppRoutes, RootRedirect, MyActivity, StaffLogin,
    DeviceCatalog, StudentDashboard, SettingsPage, UsersManage, AcademicLogin, LabUsageLogs, RoomsControl,
    StaffDashboard, WeeklyTimetable, IssueList, InteractiveFloorMap, NewIssueModal, BorrowDeviceModal,
    RoomDetailModal, NotificationBell, BookRoomModal, LecturerDashboard, Reports, CalendarView,
    to24HourTime, from24HourTime, layoutMenus, EditRoomModal, getPlacardFloorOptions,
    filterPlacardLocations, ScheduleImport, ForgotPasswordModal, getStaffMenuItems] = await Promise.all([
    vite.ssrLoadModule('/src/components/GoogleColorIcon.jsx'),
    vite.ssrLoadModule('/src/components/PageHeader.jsx'),
    vite.ssrLoadModule('/src/components/StatusTag.jsx'),
    vite.ssrLoadModule('/src/components/ClassroomQRPlacard.jsx'),
    vite.ssrLoadModule('/src/components/Layout.jsx'),
    vite.ssrLoadModule('/src/components/ProtectedRoute.jsx'),
    vite.ssrLoadModule('/src/App.jsx'),
    vite.ssrLoadModule('/src/pages/dashboard/MyActivity.jsx'),
    vite.ssrLoadModule('/src/pages/auth/StaffLogin.jsx'),
    vite.ssrLoadModule('/src/pages/devices/DeviceCatalog.jsx'),
    vite.ssrLoadModule('/src/pages/dashboard/StudentDashboard.jsx'),
    vite.ssrLoadModule('/src/pages/admin/SettingsPage.jsx'),
    vite.ssrLoadModule('/src/pages/admin/UsersManage.jsx'),
    vite.ssrLoadModule('/src/pages/auth/AcademicLogin.jsx'),
    vite.ssrLoadModule('/src/pages/admin/LabUsageLogs.jsx'),
    vite.ssrLoadModule('/src/pages/admin/RoomsControl.jsx'),
    vite.ssrLoadModule('/src/pages/dashboard/StaffDashboard.jsx'),
    vite.ssrLoadModule('/src/components/WeeklyTimetable.jsx'),
    vite.ssrLoadModule('/src/pages/issues/IssueList.jsx'),
    vite.ssrLoadModule('/src/pages/map/InteractiveFloorMap.jsx'),
    vite.ssrLoadModule('/src/pages/issues/NewIssueModal.jsx'),
    vite.ssrLoadModule('/src/pages/devices/BorrowDeviceModal.jsx'),
    vite.ssrLoadModule('/src/pages/map/RoomDetailModal.jsx'),
    vite.ssrLoadModule('/src/components/NotificationBell.jsx'),
    vite.ssrLoadModule('/src/pages/booking/BookRoomModal.jsx'),
    vite.ssrLoadModule('/src/pages/dashboard/LecturerDashboard.jsx'),
    vite.ssrLoadModule('/src/pages/admin/Reports.jsx'),
    vite.ssrLoadModule('/src/pages/booking/CalendarView.jsx'),
    vite.ssrLoadModule('/src/components/TimeWheelPicker.jsx'),
    vite.ssrLoadModule('/src/layouts/UserLayout.jsx'),
    vite.ssrLoadModule('/src/components/EditRoomModal.jsx'),
    vite.ssrLoadModule('/src/components/BatchPlacardsModal.jsx'),
    vite.ssrLoadModule('/src/pages/admin/ScheduleImport.jsx'),
    vite.ssrLoadModule('/src/pages/auth/ForgotPasswordModal.jsx'),
    vite.ssrLoadModule('/src/layouts/StaffLayout.jsx'),
  ]).then(([icon, header, status, placard, layout, route, app, activity, staffLogin, catalog, dashboard, settings, users, academicLogin, labLogs, rooms, staffDashboard, timetable, issues, floorMap, newIssue, borrow, roomDetail, bell, bookRoom, lecturerDashboard, reports, calendar, timeWheel, userLayout, editRoom, batchPlacards, scheduleImport, forgotPassword, staffLayout]) => [
    icon.default, header.default, status.default, placard.default, layout.shouldUseStaffLayout,
    route.getLoginPath, route.getUnauthorizedDestination, route.isAuthorizedRole,
    (props) => React.createElement(app.AuthProvider, props), app.AppRoutes, app.RootRedirect,
    activity.default,
    staffLogin.default,
    catalog.default,
    dashboard.default,
    settings.default,
    users.default,
    academicLogin.default,
    labLogs.default,
    rooms.default,
    staffDashboard.default,
    timetable.default,
    issues.default,
    floorMap.default,
    newIssue.default,
    borrow.default,
    roomDetail.default,
    bell.default,
    bookRoom.default,
    lecturerDashboard.default,
    reports.default,
    calendar.default,
    timeWheel.to24HourTime, timeWheel.from24HourTime,
    userLayout.menus,
    editRoom.default,
    batchPlacards.getPlacardFloorOptions, batchPlacards.filterPlacardLocations,
    scheduleImport.default,
    forgotPassword.default,
    staffLayout.getStaffMenuItems,
  ]);
});

after(async () => {
  await vite?.close();
});

test('GoogleColorIcon renders a decorative four-color icon at the requested size', () => {
  const markup = renderToStaticMarkup(React.createElement(GoogleColorIcon, { size: 32 }));

  assert.match(markup, /width="32"/);
  assert.match(markup, /height="32"/);
  assert.match(markup, /aria-hidden="true"/);
  assert.equal((markup.match(/<path /g) || []).length, 4);
});

test('PageHeader renders its title, optional content, and omits absent subtitle', () => {
  const markup = renderToStaticMarkup(React.createElement(PageHeader, {
    title: 'Room bookings',
    subtitle: 'Manage upcoming reservations',
    tag: React.createElement('span', null, 'Active'),
    extra: React.createElement('button', null, 'Create booking'),
  }));

  assert.match(markup, /Room bookings/);
  assert.match(markup, /Manage upcoming reservations/);
  assert.match(markup, /Active/);
  assert.match(markup, /Create booking/);

  const withoutSubtitle = renderToStaticMarkup(React.createElement(PageHeader, { title: 'Devices' }));
  assert.match(withoutSubtitle, /Devices/);
  assert.doesNotMatch(withoutSubtitle, /<p/);
});

test('StatusTag normalizes known states and safely labels missing or unknown states', () => {
  const renderStatus = (props) => renderToStaticMarkup(React.createElement(StatusTag, props));

  assert.match(renderStatus({ status: 'pending_lecturer' }), /Pending Lecturer Approval/);
  assert.match(renderStatus({ status: 'in_progress' }), /In Progress/);
  assert.match(renderStatus({ children: 'Available' }), /Available/);
  assert.match(renderStatus({}), /Unknown/);
  assert.match(renderStatus({ status: 'Custom state' }), /Custom state/);
});

test('ClassroomQRPlacard handles absent locations and builds encoded room links', () => {
  assert.equal(renderToStaticMarkup(React.createElement(ClassroomQRPlacard, { location: null })), '');

  const location = {
    code: 'LAB A/1',
    name: 'Networking Lab',
    category: 'Laboratory',
    floor: '2',
    capacity: 24,
  };
  const markup = renderToStaticMarkup(React.createElement(ClassroomQRPlacard, { location }));

  assert.match(markup, /LAB A\/1/);
  assert.match(markup, /Networking Lab/);
  assert.match(markup, /Floor 2/);
  assert.match(markup, /24 seats/);
  assert.match(markup, /\/qr\/LAB%20A%2F1/);
  assert.match(markup, /Download QR/);

  const preview = renderToStaticMarkup(React.createElement(ClassroomQRPlacard, {
    location,
    isPrintPreview: true,
  }));
  assert.doesNotMatch(preview, /Download QR/);
  assert.doesNotMatch(preview, /Open portal/);
});

test('Layout selects the staff shell for staff access and staff roles', () => {
  assert.equal(shouldUseStaffLayout({ role: 'student' }, false), false);
  assert.equal(shouldUseStaffLayout({ role: 'lecturer' }, false), false);
  assert.equal(shouldUseStaffLayout({ role: 'technician' }, false), true);
  assert.equal(shouldUseStaffLayout({ role: 'manager' }, false), true);
  assert.equal(shouldUseStaffLayout({ role: 'student' }, true), true);
  assert.equal(shouldUseStaffLayout(null, false), false);
});

test('ProtectedRoute applies login prefixes, role inheritance, and safe fallbacks', () => {
  assert.equal(getLoginPath('/staff/devices'), '/login/staff');
  assert.equal(getLoginPath('/admin/settings'), '/login/staff');
  assert.equal(getLoginPath('/rooms/12'), '/login/staff');
  assert.equal(getLoginPath('/maintenance'), '/login/staff');
  assert.equal(getLoginPath('/student'), '/login');

  assert.equal(isAuthorizedRole('manager', ['technician']), true);
  assert.equal(isAuthorizedRole('lecturer', ['student']), true);
  assert.equal(isAuthorizedRole('student', ['manager']), false);
  assert.equal(isAuthorizedRole('custom-role', ['custom-role']), true);
  assert.equal(isAuthorizedRole('custom-role', ['student']), false);

  assert.equal(getUnauthorizedDestination('student'), '/student');
  assert.equal(getUnauthorizedDestination('lecturer'), '/lecturer');
  assert.equal(getUnauthorizedDestination('manager'), '/staff');
});

test('App routes public QR portals and shows loading while root session is unresolved', () => {
  const renderRoute = (initialEntry) => renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(MemoryRouter, { initialEntries: [initialEntry] }, React.createElement(AppRoutes)),
  ));

  assert.match(renderRoute('/qr/DT2'), /Connecting to Classroom Portal/);
  assert.match(renderRoute('/room-feedback/DT2'), /Connecting to Classroom Portal/);

  const root = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(MemoryRouter, { initialEntries: ['/'] }, React.createElement(RootRedirect)),
  ));
  assert.match(root, /Loading FSKTM FMS/);
});

test('MyActivity renders its three activity tabs and empty-state tables without a session', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(MyActivity),
  ));

  assert.match(markup, /My Activity/);
  assert.match(markup, /Room Reservations/);
  assert.match(markup, /Device Loans/);
  assert.match(markup, /Damage Reports/);
});

test('StaffLogin renders the staff portal form and academic sign-in route', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(MemoryRouter, null, React.createElement(StaffLogin)),
  ));

  assert.match(markup, /Sign in to Staff Portal/);
  assert.match(markup, /Staff and technical operations/);
  assert.match(markup, /Forgot password\?/);
  assert.match(markup, /Go to academic sign-in/);
});

test('DeviceCatalog renders its inventory heading and searchable filter controls', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(DeviceCatalog),
  ));

  assert.match(markup, /Hardware &amp; Equipment Catalog/);
  assert.match(markup, /Search devices/);
});

test('StudentDashboard renders its activity overview and navigation actions', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(MemoryRouter, null, React.createElement(StudentDashboard)),
  ));

  assert.match(markup, /Student Overview/);
  assert.match(markup, /Active reservations/);
  assert.match(markup, /Equipment loans/);
  assert.match(markup, /Open reports/);
  assert.match(markup, /Browse devices/);
  assert.match(markup, /Floor map/);
});

test('SettingsPage renders approval policy, operating-hour fields, and save action', () => {
  const markup = renderToStaticMarkup(React.createElement(SettingsPage));

  assert.match(markup, /Faculty System Configuration/);
  assert.match(markup, /Equipment Loans Require Technician Approval/);
  assert.match(markup, /Operating Hours/);
  assert.match(markup, /Maximum Booking Duration/);
  assert.match(markup, /Save System Configuration/);
});

test('UsersManage renders account-role controls and searchable user list', () => {
  const markup = renderToStaticMarkup(React.createElement(UsersManage));

  assert.match(markup, /User Accounts &amp; Role Permissions/);
  assert.match(markup, /Provision new user/);
  assert.match(markup, /Search users/);
});

test('AcademicLogin renders the academic Google sign-in and role guidance', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(MemoryRouter, null, React.createElement(AcademicLogin)),
  ));

  assert.match(markup, /Sign in to continue/);
  assert.match(markup, /Use your official UTHM Google account/);
  assert.match(markup, /Continue with Google/);
  assert.match(markup, /Academic role assignment/);
  assert.match(markup, /Staff sign-in/);
});

test('LabUsageLogs renders attendance status metrics and searchable records', () => {
  const markup = renderToStaticMarkup(React.createElement(LabUsageLogs));

  assert.match(markup, /LOG REKOD PENGGUNAAN MAKMAL/);
  assert.match(markup, /Total Sessions/);
  assert.match(markup, /Attended On-Time/);
  assert.match(markup, /Pending QR Scan/);
  assert.match(markup, /Search lecturer, course, lab, or notes/);
});

test('RoomsControl renders reservation operations and room search', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(RoomsControl),
  ));

  assert.match(markup, /Room Facilities &amp; Reservation Control/);
  assert.match(markup, /Search rooms by name, code, category/);
});

test('StaffDashboard renders operational workload metrics and actions', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(MemoryRouter, null, React.createElement(StaffDashboard)),
  ));

  assert.match(markup, /Maintenance Rooms/);
  assert.match(markup, /Booking Approvals/);
  assert.match(markup, /Breakdown Tickets/);
  assert.match(markup, /Pending Loans/);
});

test('WeeklyTimetable consolidates recurring sessions and excludes rejected bookings', () => {
  const bookings = [
    {
      booking_id: 11,
      recurrence_group_id: 'series-1',
      course_id: 'WIF3001',
      course_name: 'Software Engineering',
      location_name: 'Lab A',
      start_time: '2026-03-02T09:00:00+08:00',
      end_time: '2026-03-02T11:00:00+08:00',
      status: 'approved',
    },
    {
      booking_id: 12,
      recurrence_group_id: 'series-1',
      course_id: 'WIF3001',
      course_name: 'Software Engineering',
      location_name: 'Lab A',
      start_time: '2026-03-09T09:00:00+08:00',
      end_time: '2026-03-09T11:00:00+08:00',
      status: 'approved',
    },
    {
      booking_id: 13,
      course_id: 'WIF9999',
      start_time: '2026-03-02T13:00:00+08:00',
      end_time: '2026-03-02T14:00:00+08:00',
      status: 'rejected',
    },
  ];
  const markup = renderToStaticMarkup(React.createElement(WeeklyTimetable, { bookings }));

  assert.match(markup, /Teaching timetable &amp; QR attendance/);
  assert.match(markup, /2 hrs\/week/);
  assert.match(markup, /Active courses/);
  assert.doesNotMatch(markup, /WIF9999/);
});

test('IssueList renders damage ticket filters and reporting action', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(IssueList),
  ));

  assert.match(markup, /Damage &amp; Breakdown Reports/);
  assert.match(markup, /Search tickets/);
  assert.match(markup, /Report breakdown/);
});

test('InteractiveFloorMap renders building and floor selectors with the live availability view', () => {
  const markup = renderToStaticMarkup(React.createElement(InteractiveFloorMap));

  assert.match(markup, /Floor Map &amp; Facility Availability/);
  assert.match(markup, /Building/);
  assert.match(markup, /Floor level/);
  assert.match(markup, /Ground Floor/);
  assert.match(markup, /Second Floor/);
});

test('NewIssueModal renders the report form for a requested open state', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(NewIssueModal, { isOpen: true, onClose: () => {} }),
  ));

  assert.match(markup, /Report Facility Damage \/ Equipment Breakdown/);
  assert.match(markup, /Select affected room or lab/);
  assert.match(markup, /Select specific equipment/);
  assert.match(markup, /Defect Description &amp; Symptoms/);
});

test('BorrowDeviceModal renders the selected device and its accessory choices', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(BorrowDeviceModal, {
      isOpen: true,
      onClose: () => {},
      device: {
        name: 'Test camera',
        serial_number: 'CAM-101',
        location_name: 'Media Lab',
        accessories: '["Battery", "Tripod"]',
      },
    }),
  ));

  assert.match(markup, /Request Hardware Loan — Test camera/);
  assert.match(markup, /Serial Number: CAM-101/);
  assert.match(markup, /Location: Media Lab/);
  assert.match(markup, /Battery/);
  assert.match(markup, /Tripod/);
});

test('RoomDetailModal opens into a contained loading state for a selected room', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(RoomDetailModal, { locationId: 7, onClose: () => {} }),
  ));

  assert.match(markup, /Facility Details/);
  assert.match(markup, /ant-drawer/);
});

test('NotificationBell renders a labeled control without requesting notifications for guests', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(NotificationBell),
  ));

  assert.match(markup, /aria-label="Notifications"/);
});

test('BookRoomModal renders facility, date, and course details for room requests', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(BookRoomModal, { isOpen: true, onClose: () => {} }),
  ));

  assert.match(markup, /Request Room Booking/);
  assert.match(markup, /Lab \/ Room Facility/);
  assert.match(markup, /Select available classroom or lab/);
  assert.match(markup, /Course Code/);
});

test('LecturerDashboard renders attendance timetable and booking summaries', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(MemoryRouter, null, React.createElement(LecturerDashboard)),
  ));

  assert.match(markup, /Lecturer Overview/);
  assert.match(markup, /Active reservations/);
  assert.match(markup, /QR verified sessions/);
  assert.match(markup, /Teaching timetable &amp; QR attendance/);
  assert.match(markup, /Book lab or room/);
});

test('Reports page renders analytics navigation for room, loan, and issue data', () => {
  const markup = renderToStaticMarkup(React.createElement(Reports));

  assert.match(markup, /Reports &amp; Analytics/);
  assert.match(markup, /Room Reservation Requests/);
  assert.match(markup, /Equipment Loan Requests/);
  assert.match(markup, /Damage &amp; Breakdown Reports/);
});

test('CalendarView renders the facility booking calendar and floor controls', () => {
  const markup = renderToStaticMarkup(React.createElement(
    AuthProvider,
    null,
    React.createElement(MemoryRouter, null, React.createElement(CalendarView)),
  ));

  assert.match(markup, /Facility Booking Calendar/);
  assert.match(markup, /Floor/);
  assert.match(markup, /Facility/);
});

test('TimeWheelPicker converts 12-hour values across midnight and noon', () => {
  assert.equal(to24HourTime(12, 0, 'AM'), '00:00');
  assert.equal(to24HourTime(12, 30, 'PM'), '12:30');
  assert.equal(to24HourTime(9, 5, 'PM'), '21:05');
  assert.deepEqual(from24HourTime('00:30'), { hour12: 12, minute: 30, period: 'AM' });
  assert.deepEqual(from24HourTime('12:15'), { hour12: 12, minute: 15, period: 'PM' });
  assert.deepEqual(from24HourTime('invalid'), { hour12: 8, minute: 0, period: 'AM' });
});

test('UserLayout defines the expected role-specific navigation groups', () => {
  assert.deepEqual(layoutMenus.Student, ['dashboard', 'availability', 'book-room', 'devices', 'my-bookings', 'report-issue']);
  assert.deepEqual(layoutMenus.Lecturer, layoutMenus.Student);
  assert.deepEqual(layoutMenus.Technician, ['dashboard', 'bookings', 'devices', 'reports']);
  assert.ok(layoutMenus.Manager.includes('users'));
  assert.ok(layoutMenus.Manager.includes('import'));
  assert.ok(layoutMenus.Manager.includes('analytics'));
});

test('EditRoomModal shows the selected facility and its editing fields', () => {
  const markup = renderToStaticMarkup(React.createElement(EditRoomModal, {
    isOpen: true,
    onClose: () => {},
    location: {
      location_id: 1,
      name: 'Networking Lab',
      code: 'LAB-NET',
      floor: 'Second',
      capacity: 30,
      category: 'Computer Lab',
      status: 'available',
    },
  }));

  assert.match(markup, /Edit Facility — Networking Lab/);
  assert.match(markup, /LAB-NET/);
  assert.match(markup, /Assign hardware item from inventory/);
});

test('BatchPlacardsModal derives sorted unique floors and filters locations', () => {
  const locations = [
    { location_id: 1, floor: 'Second' },
    { location_id: 2, floor: 'Ground' },
    { location_id: 3, floor: 'Second' },
    { location_id: 4, floor: null },
  ];

  assert.deepEqual(getPlacardFloorOptions(locations), ['All', 'Ground', 'Second']);
  assert.equal(filterPlacardLocations(locations, 'All'), locations);
  assert.deepEqual(filterPlacardLocations(locations, 'Second'), [locations[0], locations[2]]);
  assert.deepEqual(filterPlacardLocations(locations, 'Unknown'), []);
});

test('ScheduleImport renders the timetable upload and template affordances', () => {
  const markup = renderToStaticMarkup(React.createElement(ScheduleImport));

  assert.match(markup, /Semester Timetable CSV Bulk Import/);
  assert.match(markup, /Upload CSV Schedule File/);
  assert.match(markup, /Download CSV Template/);
});

test('ForgotPasswordModal renders its email recovery form when opened', () => {
  const markup = renderToStaticMarkup(React.createElement(ForgotPasswordModal, {
    isOpen: true,
    onClose: () => {},
  }));

  assert.match(markup, /Reset Account Password/);
  assert.match(markup, /registered faculty email address/);
  assert.match(markup, /University Email Address/);
  assert.match(markup, /Send Reset Link/);
});

test('StaffLayout adds administration routes only for managers', () => {
  const technicianItems = getStaffMenuItems(false);
  const managerItems = getStaffMenuItems(true);
  const technicianPaths = technicianItems.map((item) => item.key).filter(Boolean);
  const managerPaths = managerItems.map((item) => item.key).filter(Boolean);

  assert.ok(technicianPaths.includes('/staff'));
  assert.ok(technicianPaths.includes('/rooms'));
  assert.equal(technicianPaths.some((route) => route.startsWith('/admin/')), false);
  assert.ok(managerPaths.includes('/admin/users'));
  assert.ok(managerPaths.includes('/admin/settings'));
  assert.ok(managerPaths.includes('/admin/reports'));
});
