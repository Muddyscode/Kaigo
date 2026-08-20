import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthProvider";
import { Shell } from "./components/Layout";
import { AdminHome } from "./pages/admin/Dashboard";
import { AdminOrders } from "./pages/admin/Orders";
import { AdminStock } from "./pages/admin/Stock";
import { AdminUsers } from "./pages/admin/Users";
import { CustomerHome } from "./pages/customer/Dashboard";
import { NewOrder } from "./pages/customer/NewOrder";
import { OrderDetail } from "./pages/customer/OrderDetail";
import { Profile } from "./pages/customer/Profile";
import { DriverInbox } from "./pages/driver/Inbox";
import { JobDetail } from "./pages/driver/JobDetail";
import { ForgotPassword, ResetPassword } from "./pages/ForgotPassword";
import { Landing } from "./pages/Landing";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { VerifyEmail } from "./pages/VerifyEmail";
import type { Role } from "./api/client";

function Guard({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-8">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/verify" element={<VerifyEmail />} />
      <Route path="/forgot" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route
        element={
          <Guard roles={["USER"]}>
            <Shell />
          </Guard>
        }
      >
        <Route path="/app" element={<CustomerHome />} />
        <Route path="/app/new" element={<NewOrder />} />
        <Route path="/app/orders/:id" element={<OrderDetail />} />
        <Route path="/app/profile" element={<Profile />} />
      </Route>

      <Route
        element={
          <Guard roles={["DRIVER"]}>
            <Shell />
          </Guard>
        }
      >
        <Route path="/driver" element={<DriverInbox />} />
        <Route path="/driver/jobs/:id" element={<JobDetail />} />
      </Route>

      <Route
        element={
          <Guard roles={["ADMIN"]}>
            <Shell />
          </Guard>
        }
      >
        <Route path="/admin" element={<AdminHome />} />
        <Route path="/admin/orders" element={<AdminOrders />} />
        <Route path="/admin/users" element={<AdminUsers />} />
        <Route path="/admin/stock" element={<AdminStock />} />
      </Route>
    </Routes>
  );
}
