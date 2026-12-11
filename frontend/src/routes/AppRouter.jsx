// src/routes/AppRouter.jsx
import { lazy, Suspense } from "react";
import FirstRunGate from "../features/onboarding/FirstRunGate";
import ScrollManager from "./ScrollManager";
import { Loading } from "../components/ui/States";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

// Pages publiques

// Pages participant
import HomePage from "../pages/participant/HomePage";
import EventListPage from "../pages/participant/EventListPage";
import EventDetailsPage from "../pages/participant/EventDetailsPage";
const UserQrCodesPage = lazy(() => import("../pages/participant/UserQrCodesPage"));
const AdvancedFilterPage = lazy(() => import("../pages/participant/AdvancedFilterPage"));
const PastEventsPage = lazy(() => import("../pages/participant/PastEventsPage"));
const PaymentRequestsPage = lazy(() => import("../pages/organizer/PaymentRequestsPage"));
const FavoritesPage = lazy(() => import("../pages/participant/FavoritesPage"));

// Pages Organisateur
const EventForm = lazy(() => import("../pages/organizer/CreateEventPage"));
const OrganizerProfile = lazy(() => import("../pages/organizer/ProfilOrganisateur"));
const DashboardPage = lazy(() => import("../pages/organizer/DashboardPage"));

// Autres imports
// import AdminDashboard from "../pages/admin/AdminDashboard";
import RoleRouter from "./RoleRouter";
import PrivateRoute from "./PrivateRoute";
const Unauthorized = lazy(() => import("../pages/public/Unauthorized"));
const ProfilePage = lazy(() => import("../pages/user/ProfilePage"));
const AuthFormRegisterConnection = lazy(() => import("../features/auth/components/AuthForm"));
const AdminDashboard = lazy(() => import("../features/admin/components/AdminDashboard"));
const ScanQrPage = lazy(() => import("../pages/organizer/ScanQrPage"));
const HelpPage = lazy(() => import("../pages/public/HelpPage"));
const AccountSettingsPage = lazy(() => import("../pages/user/AccountSettingsPage"));
const ForgotPasswordPage = lazy(() => import("../pages/auth/ForgotPasswordPage"));
const VerifyEmailPage = lazy(() => import("../pages/auth/VerifyEmailPage"));
const ResetPasswordPage = lazy(() => import("../pages/auth/ResetPasswordPage"));
const LegalPage = lazy(() => import("../pages/public/LegalPage"));
const RelayEventsPage = lazy(() => import("../pages/admin/RelayEventsPage"));
const RelayLinkPage = lazy(() => import("../pages/public/RelayLinkPage"));
const NotFoundPage = lazy(() => import("../pages/public/NotFoundPage"));
const PaymentReturnPage = lazy(() => import("../pages/participant/PaymentReturnPage"));
const InvitationPage = lazy(() => import("../pages/public/InvitationPage"));
const GuestsPage = lazy(() => import("../pages/organizer/GuestsPage"));
const OnboardingPage = lazy(() => import("../features/onboarding/OnboardingPage"));
const InterestsPage = lazy(() => import("../features/onboarding/InterestsPage"));
const SettingsPage = lazy(() => import("../pages/user/SettingsPage"));
const BecomeOrganizerPage = lazy(() => import("../pages/organizer/BecomeOrganizerPage"));
const FeedPage = lazy(() => import("../pages/participant/FeedPage"));
const HistoryPage = lazy(() => import("../pages/organizer/HistoryPage"));

const AppRouter = () => {
  return (
    <Router>
      <FirstRunGate />
      <ScrollManager />
      <Suspense fallback={<Loading className="min-h-screen" />}>
      <Routes>
        {/* Premier lancement : présentation puis centres d'intérêt */}
        <Route path="/bienvenue" element={<OnboardingPage />} />
        <Route
          path="/centres-interet"
          element={
            <PrivateRoute allowedRoles={["Participant", "Organisateur", "Administrateur"]}>
              <InterestsPage />
            </PrivateRoute>
          }
        />
        {/* Routes publiques */}
        <Route path="/home" element={<HomePage />} />
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<AuthFormRegisterConnection />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        <Route path="/user-profile" element={<ProfilePage />} />
        <Route path="/events" element={<EventListPage />} />
        <Route path="/fil" element={<FeedPage />} />
        <Route path="/parametres" element={<SettingsPage />} />
        <Route
          path="/historique"
          element={
            <PrivateRoute allowedRoles={["Organisateur", "Administrateur"]}>
              <HistoryPage />
            </PrivateRoute>
          }
        />
        <Route path="/past-events" element={<PastEventsPage />} />
        <Route path="/filters" element={<AdvancedFilterPage />} />
        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="/qrevent_help" element={<HelpPage />} />
        <Route path="/aide" element={<HelpPage />} />
        <Route path="/a-propos" element={<LegalPage page="a-propos" />} />
        <Route path="/mentions-legales" element={<LegalPage page="mentions-legales" />} />
        <Route path="/cgu" element={<LegalPage page="cgu" />} />
        <Route path="/confidentialite" element={<LegalPage page="confidentialite" />} />
        <Route path="/contact" element={<LegalPage page="contact" />} />
        {/* Invitation personnelle : aucun compte requis */}
        <Route path="/i/:token" element={<InvitationPage />} />

        {/* Routes protégées */}
        <Route
          path="/favoris"
          element={
            <PrivateRoute allowedRoles={["Participant", "Organisateur", "Administrateur"]}>
              <FavoritesPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/my-qrcodes"
          element={
            <PrivateRoute
              allowedRoles={["Participant", "Organisateur", "Administrateur"]}
            >
              <UserQrCodesPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/dashboard/events/:id/paiements"
          element={
            <PrivateRoute allowedRoles={["Organisateur", "Administrateur"]}>
              <PaymentRequestsPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/dashboard/events/:id/invites"
          element={
            <PrivateRoute allowedRoles={["Organisateur", "Administrateur"]}>
              <GuestsPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/paiement/retour"
          element={
            <PrivateRoute allowedRoles={["Participant", "Organisateur", "Administrateur"]}>
              <PaymentReturnPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/scan"
          element={
            <PrivateRoute allowedRoles={["Organisateur", "Administrateur"]}>
              <ScanQrPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/dashboard"
          element={
            <PrivateRoute allowedRoles={["Organisateur", "Administrateur"]}>
              <DashboardPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/devenir-organisateur"
          element={
            <PrivateRoute allowedRoles={["Participant", "Organisateur", "Administrateur"]}>
              <BecomeOrganizerPage />
            </PrivateRoute>
          }
        />
        <Route path="/categories/:name" element={<EventListPage />} />
        <Route path="/events/:id" element={<EventDetailsPage />} />

        {/* Routes Organisateur */}
        <Route
          path="/createevent"
          element={
            <PrivateRoute allowedRoles={["Organisateur", "Administrateur"]}>
              <EventForm />
            </PrivateRoute>
          }
        />
        <Route
          path="/organizer"
          element={
            <PrivateRoute allowedRoles={["Organisateur"]}>
              <OrganizerProfile />
            </PrivateRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <PrivateRoute allowedRoles={["Administrateur"]}>
              <AdminDashboard />
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/relais"
          element={
            <PrivateRoute allowedRoles={["Administrateur"]}>
              <RelayEventsPage />
            </PrivateRoute>
          }
        />
        {/* Lien envoyé à l'organisateur d'un événement relayé (sans compte) */}
        <Route path="/relais/:token" element={<RelayLinkPage />} />
        <Route
          path="/account-settings"
          element={
            <PrivateRoute
              allowedRoles={["Participant", "Organisateur", "Administrateur"]}
            >
              <AccountSettingsPage />
            </PrivateRoute>
          }
        />

        {/* Toute autre adresse : page 404 (avant : page blanche) */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
    </Router>
  );
};

export default AppRouter;
