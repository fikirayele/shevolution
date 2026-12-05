import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import { AuthProvider, useAuth } from "./auth";
import { DashboardLayout, Loader, PublicLayout } from "./components";
import { AdminAuditPage, AdminCampaignPage, AdminContentPage, AdminReviewPage, AdminRewardsPage, AdminUsersPage, AuthPage, CampaignsPage, CenterManagementPage, CenterOrganisationPage, ContentListPage, DashboardHome, EarlyShieldPage, EventsPage, HomePage, LearningHistoryPage, ProfilePage, ResourceDetailPage, SupportPage } from "./pages";
import { HerVoiceChat } from "./HerVoiceChat";

function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) return <Loader label="Checking your account" />;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function RequireRole({ role, children }: { role: "Admin" | "ProtectedCenter" | "User"; children: ReactNode }) {
  const { user } = useAuth();
  return user?.role === role ? children : <Navigate to="/dashboard" replace />;
}

function RouteTree() {
  return <Routes>
    <Route element={<PublicLayout />}>
      <Route index element={<HomePage />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/learn/:kind" element={<ContentListPage />} />
      <Route path="/stories/:id" element={<ResourceDetailPage />} />
      <Route path="/courses/:id" element={<ResourceDetailPage />} />
      <Route path="/scenarios/:id" element={<ResourceDetailPage />} />
      <Route path="/campaigns" element={<CampaignsPage />} />
      <Route path="/support" element={<SupportPage />} />
      <Route path="/support/:id" element={<SupportPage />} />
      <Route path="/events" element={<EventsPage />} />
      <Route path="/earlyshield" element={<EarlyShieldPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
    <Route element={<RequireAuth />}>
      <Route path="/dashboard" element={<DashboardLayout />}>
        <Route index element={<DashboardHome />} />
        <Route path="learning" element={<RequireRole role="User"><LearningHistoryPage /></RequireRole>} />
        <Route path="profile" element={<RequireRole role="User"><ProfilePage /></RequireRole>} />
        <Route path="organisation" element={<RequireRole role="ProtectedCenter"><CenterOrganisationPage /></RequireRole>} />
        <Route path="management" element={<RequireRole role="ProtectedCenter"><CenterManagementPage /></RequireRole>} />
        <Route path="review" element={<RequireRole role="Admin"><AdminReviewPage /></RequireRole>} />
        <Route path="users" element={<RequireRole role="Admin"><AdminUsersPage /></RequireRole>} />
        <Route path="content" element={<RequireRole role="Admin"><AdminContentPage /></RequireRole>} />
        <Route path="campaigns" element={<RequireRole role="Admin"><AdminCampaignPage /></RequireRole>} />
        <Route path="rewards" element={<RequireRole role="Admin"><AdminRewardsPage /></RequireRole>} />
        <Route path="audit" element={<RequireRole role="Admin"><AdminAuditPage /></RequireRole>} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Route>
  </Routes>;
}

export default function App() {
  return <BrowserRouter><AuthProvider><RouteTree /><HerVoiceChat /></AuthProvider></BrowserRouter>;
}
