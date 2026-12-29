import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import "./App.css";
import NotFound from "./pages/NotFound";
import Register from "./pages/register";
import Profile from "./pages/Profile";
import useAuthStore from "./stores/authStore";
import AccessDenied from "./pages/AccessDenied";
import ServerError from "./pages/ServerError";
import PileDrawer from "./pages/PileDrawer";
import DeckManagement from "./pages/admin/DeckManagement";
import CardManagement from "./pages/admin/CardManagement";
import RagSettings from "./pages/admin/RagSettings";
import RagDocuments from "./pages/admin/RagDocuments";
import RagUsageReport from "./pages/admin/RagUsageReport";
import Login from "./pages/LoginPage";
import PileList from "./pages/pilelist";
import PileDetail from "./pages/PileDetail";
import ReadingRoom from "./pages/ReadingRoom";
import UserProfilePage from "./pages/UserProfile";
import UserDeckExplorer from "./pages/UserDeckExplorer";
import UserPileList from "./pages/UserPileList";
import UserPileDetail from "./pages/UserPileDetail";

function ScrollToTopOnNavigate() {
  const { pathname } = useLocation();
  useEffect(() => {
    try {
      window.scrollTo(0, 0);
    } catch {
      // Ignore in non-DOM test environments
    }
  }, [pathname]);
  return null;
}

const App = () => {
  const user = useAuthStore((state) => state.user);
  const validateSession = useAuthStore((state) => state.validateSession);

  useEffect(() => {
    validateSession();
  }, [validateSession]);

  return (
    <BrowserRouter>
      <ScrollToTopOnNavigate />
      <Routes>
        <Route path="/" element={<ReadingRoom />} />
        <Route path="/tarot" element={<UserDeckExplorer />} />
        <Route element={<Layout />}>
          <Route element={<ProtectedRoute adminOnly />}>
            <Route path="/admin" element={<PileDrawer />} />
            <Route path="/admin/decks" element={<DeckManagement />} />
            <Route
              path="/admin/decks/:deckId/cards"
              element={<CardManagement />}
            />
            <Route path="/admin/piles" element={<PileList />} />
            <Route path="/admin/piles/:pileId" element={<PileDetail />} />
            <Route path="/admin/piles/add" element={<PileDrawer />} />
            <Route path="/admin/rag/documents" element={<RagDocuments />} />
            <Route path="/admin/rag/settings" element={<RagSettings />} />
            <Route path="/admin/rag/reports" element={<RagUsageReport />} />
            <Route path="/admin/profile" element={<Profile />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<UserProfilePage />} />
          <Route path="/piles" element={<UserPileList />} />
          <Route path="/piles/:pileId" element={<UserPileDetail />} />
        </Route>
        <Route
          path="/login"
          element={!user ? <Login /> : <Navigate replace to="/" />}
        />
        <Route
          path="/register"
          element={!user ? <Register /> : <Navigate replace to="/" />}
        />
        <Route path="/500" element={<ServerError />} />
        <Route path="/403" element={<AccessDenied />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
