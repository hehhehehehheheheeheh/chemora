import { Suspense, lazy, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { setUnauthorizedHandler } from '@/api/httpClient';
import { PublicLayout } from '@/layouts/PublicLayout';
import { StudentLayout } from '@/layouts/StudentLayout';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { StudentRegisterPage } from '@/pages/auth/StudentRegisterPage';
import { ExamHubPage } from '@/pages/student/ExamHubPage';
import { ExamResultPage } from '@/pages/student/ExamResultPage';
import { ExamRoomPage } from '@/pages/student/ExamRoomPage';
import { LearningHubPage } from '@/pages/student/LearningHubPage';
import { LessonReaderPage } from '@/pages/student/LessonReaderPage';
import { MaterialsPage } from '@/pages/student/MaterialsPage';
import { StudentDashboardPage } from '@/pages/student/StudentDashboardPage';
import { StudentGameRoomLivePage } from '@/pages/student/StudentGameRoomLivePage';
import { StudentGameRoomsPage } from '@/pages/student/StudentGameRoomsPage';

// Lazy-loaded Student feature pages
const InsightsPage = lazy(() => import('@/pages/student/InsightsPage'));
const LabHubPage = lazy(() => import('@/pages/student/LabHubPage'));
const LibraryHubPage = lazy(() => import('@/pages/student/LibraryHubPage'));
const MistakeBookPage = lazy(() => import('@/pages/student/MistakeBookPage'));
const FormulaBookPage = lazy(() => import('@/pages/student/FormulaBookPage'));
const SoloGamesPage = lazy(() => import('@/pages/student/SoloGamesPage'));
const StudentClassesPage = lazy(() => import('@/pages/student/StudentClassesPage'));
const AchievementsPage = lazy(() => import('@/pages/student/AchievementsPage'));
const StudyTutorPage = lazy(() => import('@/pages/student/StudyTutorPage'));

// Lazy-loaded Owner System routes
const OwnerLayout = lazy(() => import('@/layouts/OwnerLayout'));
const OwnerDashboardPage = lazy(() => import('@/pages/owner/OwnerDashboardPage'));
const OwnerUsersPage = lazy(() => import('@/pages/owner/OwnerUsersPage'));
const OwnerStudentsPage = lazy(() => import('@/pages/owner/OwnerStudentsPage'));
const OwnerAssignmentsPage = lazy(() => import('@/pages/owner/OwnerAssignmentsPage'));
const OwnerSettingsPage = lazy(() => import('@/pages/owner/OwnerSettingsPage'));
const OwnerAuditLogsPage = lazy(() => import('@/pages/owner/OwnerAuditLogsPage'));

// Lazy-loaded Admin (Giáo viên) routes
const AdminLayout = lazy(() => import('@/layouts/AdminLayout'));
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage'));
const AdminLessonsPage = lazy(() => import('@/pages/admin/AdminLessonsPage'));
const AdminLessonEditorPage = lazy(() => import('@/pages/admin/AdminLessonEditorPage'));
const AdminMaterialsPage = lazy(() => import('@/pages/admin/AdminMaterialsPage'));
const AdminExamsPage = lazy(() => import('@/pages/admin/AdminExamsPage'));
const AdminExamEditorPage = lazy(() => import('@/pages/admin/AdminExamEditorPage'));
const AdminExamResultsPage = lazy(() => import('@/pages/admin/AdminExamResultsPage'));
const QuestionBankPage = lazy(() => import('@/pages/admin/QuestionBankPage'));
const AdminClassesPage = lazy(() => import('@/pages/admin/AdminClassesPage'));
const AdminGameRoomsPage = lazy(() => import('@/pages/admin/AdminGameRoomsPage'));
const AdminGameRoomLivePage = lazy(() => import('@/pages/admin/AdminGameRoomLivePage'));

function WorkspaceFallback({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg text-ink-muted">
      <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function App() {
  const queryClient = useQueryClient();

  useEffect(() => {
    setUnauthorizedHandler((scope) => {
      if (scope === 'admin') {
        queryClient.setQueryData(['admin', 'me'], null);
        queryClient.removeQueries({
          predicate: (query) =>
            (query.queryKey[0] === 'admin' || query.queryKey[0] === 'owner') &&
            query.queryKey[1] !== 'me',
        });
      } else if (scope === 'student') {
        queryClient.setQueryData(['student', 'me'], null);
        queryClient.removeQueries({
          predicate: (query) => query.queryKey[0] === 'student' && query.queryKey[1] !== 'me',
        });
      }
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [queryClient]);

  return (
    <BrowserRouter>
      <Routes>
        {/* 1. Public Marketing Page (minimal intro + unified login/register) */}
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
        </Route>

        {/* Shared Auth Split-Screen Pages */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<StudentRegisterPage />} />

        {/* 2. Protected Student LMS Pages */}
        <Route path="/app" element={<StudentLayout />}>
          <Route index element={<StudentDashboardPage />} />
          <Route path="learn" element={<LearningHubPage />} />
          <Route path="lessons/:slug" element={<LessonReaderPage />} />
          <Route path="materials" element={<MaterialsPage />} />
          <Route path="exams" element={<ExamHubPage />} />
          <Route path="results/:attemptId" element={<ExamResultPage />} />
          <Route
            path="insights"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải phân tích năng lực..." />}>
                <InsightsPage />
              </Suspense>
            }
          />
          <Route
            path="library"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải thư viện của tôi..." />}>
                <LibraryHubPage />
              </Suspense>
            }
          />
          <Route
            path="library/mistakes"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải sổ tay câu sai..." />}>
                <MistakeBookPage />
              </Suspense>
            }
          />
          <Route
            path="library/formulas"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải sổ tay công thức..." />}>
                <FormulaBookPage />
              </Suspense>
            }
          />
          <Route
            path="lab"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải phòng thí nghiệm ảo..." />}>
                <LabHubPage />
              </Suspense>
            }
          />
          <Route path="rooms" element={<StudentGameRoomsPage />} />
          <Route
            path="rooms/solo"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải trò chơi tự luyện..." />}>
                <SoloGamesPage />
              </Suspense>
            }
          />
          <Route path="rooms/:id" element={<StudentGameRoomLivePage />} />
          <Route
            path="classes"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải lớp học của tôi..." />}>
                <StudentClassesPage />
              </Suspense>
            }
          />
          <Route
            path="achievements"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải thành tích học tập..." />}>
                <AchievementsPage />
              </Suspense>
            }
          />
          <Route
            path="tutor"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải trợ lý tra cứu..." />}>
                <StudyTutorPage />
              </Suspense>
            }
          />
        </Route>

        {/* Protected Student Focus-Mode Exam Room (outside StudentLayout sidebar) */}
        <Route path="/app/exams/:examId/attempt/:attemptId" element={<ExamRoomPage />} />

        {/* Legacy admin login bookmark alias -> unified login */}
        <Route path="/admin/login" element={<Navigate to="/login" replace />} />

        {/* 3. Protected Owner System Administration Pages */}
        <Route
          path="/owner"
          element={
            <Suspense fallback={<WorkspaceFallback label="Đang tải không gian quản trị hệ thống..." />}>
              <OwnerLayout />
            </Suspense>
          }
        >
          <Route
            index
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải tổng quan hệ thống..." />}>
                <OwnerDashboardPage />
              </Suspense>
            }
          />
          <Route
            path="users"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải danh sách Admin..." />}>
                <OwnerUsersPage />
              </Suspense>
            }
          />
          <Route
            path="users/new"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang mở biểu mẫu cấp tài khoản..." />}>
                <OwnerUsersPage creating />
              </Suspense>
            }
          />
          <Route
            path="students"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải danh sách học sinh..." />}>
                <OwnerStudentsPage />
              </Suspense>
            }
          />
          <Route
            path="assignments"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải phân công nội dung..." />}>
                <OwnerAssignmentsPage />
              </Suspense>
            }
          />
          <Route
            path="settings"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải cấu hình hệ thống..." />}>
                <OwnerSettingsPage />
              </Suspense>
            }
          />
          <Route
            path="audit-logs"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải nhật ký hệ thống..." />}>
                <OwnerAuditLogsPage />
              </Suspense>
            }
          />
        </Route>

        {/* 4. Protected Admin (Giáo viên) Teaching Pages */}
        <Route
          path="/admin"
          element={
            <Suspense fallback={<WorkspaceFallback label="Đang tải không gian giảng dạy..." />}>
              <AdminLayout />
            </Suspense>
          }
        >
          <Route
            index
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải bảng giảng dạy..." />}>
                <AdminDashboardPage />
              </Suspense>
            }
          />
          {/* Legacy staff account paths: Owner is remapped in StaffShell; Admin returns to /admin */}
          <Route path="users" element={<Navigate to="/admin" replace />} />
          <Route path="users/new" element={<Navigate to="/admin" replace />} />
          <Route
            path="lessons"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải chương & bài học..." />}>
                <AdminLessonsPage />
              </Suspense>
            }
          />
          <Route
            path="lessons/new"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang mở trình soạn bài học..." />}>
                <AdminLessonEditorPage />
              </Suspense>
            }
          />
          <Route
            path="lessons/:id/edit"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải bài học..." />}>
                <AdminLessonEditorPage />
              </Suspense>
            }
          />
          <Route
            path="materials"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải lộ trình & tài liệu..." />}>
                <AdminMaterialsPage />
              </Suspense>
            }
          />
          <Route
            path="exams"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải danh sách đề thi..." />}>
                <AdminExamsPage />
              </Suspense>
            }
          />
          <Route
            path="exams/new"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang mở trình tạo đề thi..." />}>
                <AdminExamEditorPage />
              </Suspense>
            }
          />
          <Route
            path="exams/:id/edit"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải đề thi..." />}>
                <AdminExamEditorPage />
              </Suspense>
            }
          />
          <Route
            path="exams/:id/results"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải kết quả đề thi..." />}>
                <AdminExamResultsPage />
              </Suspense>
            }
          />
          <Route
            path="questions"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải ngân hàng câu hỏi..." />}>
                <QuestionBankPage />
              </Suspense>
            }
          />
          <Route
            path="classes"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải quản lý lớp học..." />}>
                <AdminClassesPage />
              </Suspense>
            }
          />
          <Route
            path="rooms"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang tải phòng trò chơi..." />}>
                <AdminGameRoomsPage />
              </Suspense>
            }
          />
          <Route
            path="rooms/:id"
            element={
              <Suspense fallback={<WorkspaceFallback label="Đang mở phòng điều khiển..." />}>
                <AdminGameRoomLivePage />
              </Suspense>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
