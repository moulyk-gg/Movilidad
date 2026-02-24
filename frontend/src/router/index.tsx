import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { LandingPage } from '../pages/public/LandingPage';
import { LoginPage } from '../pages/public/LoginPage';
import { RegisterStudentPage } from '../pages/public/RegisterStudentPage';
import { ApplyDriverPage } from '../pages/public/ApplyDriverPage';
import { StudentDashboardPage } from '../pages/student/StudentDashboardPage';
import { StudentRouteDetailPage } from '../pages/student/StudentRouteDetailPage';
import { StudentReservationsPage } from '../pages/student/StudentReservationsPage';
import { DriverDashboardPage } from '../pages/driver/DriverDashboardPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <LandingPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register-student', element: <RegisterStudentPage /> },
      { path: 'apply-driver', element: <ApplyDriverPage /> }
    ]
  },
  {
    path: '/student',
    element: <ProtectedRoute allowedRoles={['STUDENT']} />,
    children: [
      {
        path: '',
        element: <AppLayout />,
        children: [
          { index: true, element: <StudentDashboardPage /> },
          { path: 'routes/:id', element: <StudentRouteDetailPage /> },
          { path: 'reservations', element: <StudentReservationsPage /> }
        ]
      }
    ]
  },
  {
    path: '/driver',
    element: <ProtectedRoute allowedRoles={['DRIVER']} />,
    children: [
      {
        path: '',
        element: <AppLayout />,
        children: [{ index: true, element: <DriverDashboardPage /> }]
      }
    ]
  },
  {
    path: '/admin',
    element: <ProtectedRoute allowedRoles={['ADMIN']} />,
    children: [
      {
        path: '',
        element: <AppLayout />,
        children: [{ index: true, element: <AdminDashboardPage /> }]
      }
    ]
  }
]);

