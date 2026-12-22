import {
  BookOpen,
  ClipboardCheck,
  Database,
  FileText,
  Gamepad2,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import { StaffShell, type StaffNavItem } from './StaffShell';

const ADMIN_NAV: readonly StaffNavItem[] = [
  { to: '/admin', label: 'Tổng quan giảng dạy', icon: LayoutDashboard, end: true },
  { to: '/admin/classes', label: 'Quản lý lớp học', icon: Users, end: false },
  { to: '/admin/lessons', label: 'Chương & bài học', icon: BookOpen, end: false },
  { to: '/admin/materials', label: 'Lộ trình & tài liệu', icon: FileText, end: false },
  { to: '/admin/questions', label: 'Ngân hàng câu hỏi', icon: Database, end: false },
  { to: '/admin/exams', label: 'Đề thi & kết quả', icon: ClipboardCheck, end: false },
  { to: '/admin/rooms', label: 'Phòng trò chơi', icon: Gamepad2, end: false },
];

export default function AdminLayout() {
  return (
    <StaffShell
      expectedRole="admin"
      brandTitle="CHEMORA GIÁO VIÊN"
      brandSubtitle="Không gian giảng dạy"
      navHeading="Giảng dạy & Học liệu"
      headerTitle="Bảng giảng dạy Admin (Giáo viên)"
      roleBadgeLabel="Admin · Giáo viên"
      navItems={ADMIN_NAV}
    />
  );
}
