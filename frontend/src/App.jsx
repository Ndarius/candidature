import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Campaigns from './pages/Campaigns';
import CampaignDetail from './pages/CampaignDetail';
import PublicApply from './pages/PublicApply';
import PublicOffers from './pages/PublicOffers';

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="container"><p>Chargement...</p></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/" element={<PublicOffers />} />
          <Route path="/apply/:id" element={<PublicApply />} />
          <Route path="/login" element={<Login />} />

          {/* Admin / RH */}
          <Route path="/admin" element={<Protected><Layout /></Protected>}>
            <Route index element={<Dashboard />} />
            <Route path="campaigns" element={<Campaigns />} />
            <Route path="campaigns/:id" element={<CampaignDetail />} />
          </Route>

          {/* Compat anciens liens */}
          <Route path="/campaigns" element={<Navigate to="/admin/campaigns" replace />} />
          <Route path="/campaigns/:id" element={<Navigate to="/admin/campaigns/:id" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
