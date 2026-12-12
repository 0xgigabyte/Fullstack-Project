import { Navigate, Route, Routes } from 'react-router-dom';
import { ROLES } from '../constants/roles';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ActivitiesPage } from '../pages/ActivitiesPage';
import { CompaniesPage } from '../pages/CompaniesPage';
import { CampaignsPage } from '../pages/CampaignsPage';
import { CompanyDetailPage } from '../pages/CompanyDetailPage';
import { ContactsPage } from '../pages/ContactsPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ForcePasswordChangePage } from '../pages/ForcePasswordChangePage';
import { LeadDetailPage } from '../pages/LeadDetailPage';
import { LeadsPage } from '../pages/LeadsPage';
import { LoginPage } from '../pages/LoginPage';
import { ProfilePage } from '../pages/ProfilePage';
import { RegisterPage } from '../pages/RegisterPage';
import { UnauthorizedPage } from '../pages/UnauthorizedPage';
import { UsersPage } from '../pages/UsersPage';
import { ProtectedRoute } from './ProtectedRoute';
import { PublicOnlyRoute } from './PublicOnlyRoute';
import { RoleRoute } from './RoleRoute';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/change-password" element={<ForcePasswordChangePage />} />

        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/companies" element={<CompaniesPage />} />
          <Route path="/companies/:id" element={<CompanyDetailPage />} />
          <Route path="/contacts" element={<ContactsPage />} />
          <Route path="/activities" element={<ActivitiesPage />} />
          <Route element={<RoleRoute allowedRoles={[ROLES.ADMIN, ROLES.MARKETING_MANAGER]} />}>
            <Route path="/campaigns" element={<CampaignsPage />} />
          </Route>
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          <Route
            element={
              <RoleRoute
                allowedRoles={[ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.SALES_REPRESENTATIVE]}
              />
            }
          >
            <Route path="/leads" element={<LeadsPage />} />
            <Route path="/leads/:id" element={<LeadDetailPage />} />
          </Route>

          <Route element={<RoleRoute allowedRoles={[ROLES.ADMIN, ROLES.SALES_MANAGER]} />}>
            <Route path="/users" element={<UsersPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
