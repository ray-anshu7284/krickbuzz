import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import LiveMatch from "./pages/LiveMatch.jsx";
import Predictions from "./pages/Predictions.jsx";
import FanChat from "./pages/FanChat.jsx";
import AskMatch from "./pages/AskMatch.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";

function App() {
  const location = useLocation();
  const isAuthPage =
    location.pathname === "/login" ||
    location.pathname === "/signup" ||
    location.pathname === "/forgot-password";

  if (isAuthPage) {
    return (
      <div className="flex min-h-screen flex-col bg-[#f3f5f8] text-slate-900">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
          </Routes>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#e3e6e9] text-slate-900">
      <div className="mx-auto flex min-h-screen w-full max-w-[1060px] flex-col bg-[#f8fafc] shadow-[0_0_24px_rgba(15,23,42,0.06)]">
        <Navbar />

        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/matches/:matchId" element={<LiveMatch />} />
            <Route path="/ask-match/:matchId" element={<AskMatch />} />

            <Route
              path="/predictions/:matchId"
              element={
                <ProtectedRoute>
                  <Predictions />
                </ProtectedRoute>
              }
            />
            <Route
              path="/chat/:matchId"
              element={
                <ProtectedRoute>
                  <FanChat />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <Footer />
      </div>
    </div>
  );
}

export default App;
