/**
 * Route table.
 *
 *  Public:     /login, /register, /about, /project (PublicLayout picks the shell)
 *  Protected:  "/" is a layout route (Navbar + Outlet + Footer) wrapped in
 *              <ProtectedRoute>. Its children are NESTED routes, several of
 *              which take URL PARAMS (:id).
 *  Fallback:   "*" -> NotFound
 */
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute';
import AppLayout from './components/AppLayout/AppLayout';

import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import Dashboard from './pages/Dashboard/Dashboard';
import Journeys from './pages/Journeys/Journeys';
import JourneyNew from './pages/Journeys/JourneyNew';
import JourneyDetail from './pages/Journeys/JourneyDetail';
import Requests from './pages/Requests/Requests';
import RequestForm from './pages/Requests/RequestForm';
import Matches from './pages/Matches/Matches';
import MatchDetail from './pages/Matches/MatchDetail';
import Regroup from './pages/Regroup/Regroup';
import YatriBot from './pages/Bot/YatriBot';
import Profile from './pages/Profile/Profile';
import About from './pages/About/About';
import Project from './pages/Project/Project';
import NotFound from './pages/NotFound/NotFound';
import PublicLayout from './components/PublicLayout/PublicLayout';

export default function App() {
  return (
    <Routes>
      {/* ---------- public ---------- */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* ---------- protected + nested ---------- */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />

        <Route path="journeys">
          <Route index element={<Journeys />} />
          <Route path="new" element={<JourneyNew />} />
          <Route path=":id" element={<JourneyDetail />} />
        </Route>

        <Route path="requests">
          <Route index element={<Requests />} />
          <Route path="new" element={<RequestForm />} />
          <Route path=":id/edit" element={<RequestForm />} />
        </Route>

        <Route path="matches">
          <Route index element={<Matches />} />
          <Route path=":id" element={<MatchDetail />} />
        </Route>

        <Route path="regroup" element={<Regroup />} />
        <Route path="bot" element={<YatriBot />} />
        <Route path="profile" element={<Profile />} />
      </Route>

      {/* ---------- public, but uses the app shell when logged in ---------- */}
      <Route element={<PublicLayout />}>
        <Route path="/about" element={<About />} />
        <Route path="/project" element={<Project />} />
      </Route>

      {/* ---------- fallback ---------- */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
