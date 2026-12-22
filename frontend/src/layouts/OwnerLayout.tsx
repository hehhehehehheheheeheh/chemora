import {
  FolderKanban,
  GraduationCap,
  History,
  LayoutDashboard,
  Settings,
  UsersRound,
} from 'lucide-react';
import { StaffShell, type StaffNavItem } from './StaffShell';

const OWNER_NAV: readonly StaffNavItem[] = [
  { to: '/owner', label: 'Tổng quan hệ thống', icon: LayoutDashboard, end: true },
  { to: '/owner/users', label: 'Tài khoản Admin', icon: UsersRound, end: false },
  { to: '/owner/students', label: 'Học sinh', icon: GraduationCap, end: true },
  { to: '/owner/assignments', label: 'Phân công nội dung', icon: FolderKanban, end: true },
  { to: '/owner/settings', label: 'Cấu hình', icon: Settings, end: true },
  { to: '/owner/audit-logs', label: 'Nhật ký', icon: History, end: true },
];

export default function OwnerLayout() {
  return (
    <StaffShell
      expectedRole="owner"
      brandTitle="CHEMORA OWNER"
      brandSubtitle="Quản trị hệ thống"
      navHeading="Hệ thống & Tài khoản"
      headerTitle="Không gian Chủ hệ thống"
      roleBadgeLabel="Owner"
      navItems={OWNER_NAV}
    />
  );
}
