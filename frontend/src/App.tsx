import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import type { Role } from "./api/client";
import { homeFor, useAuth } from "./auth/AuthProvider";
import { Shell } from "./components/Shell";
import { AdminBoard } from "./pages/admin/Board";
import { AdminOrders } from "./pages/admin/Orders";
import { AdminStock } from "./pages/admin/Stock";
import { AdminUsers } from "./pages/admin/Users";
import { ForgotPassword, ResetPassword } from "./pages/auth/Password";
import { Register } from "./pages/auth/Register";
import { SignIn } from "./pages/auth/SignIn";
import { VerifyEmail } from "./pages/auth/VerifyEmail";
import { CustomerHome } from "./pages/customer/Home";
import { NewOrder } from "./pages/customer/NewOrder";
import { Profile } from "./pages/customer/Profile";
import { Jobs } from "./pages/driver/Jobs";
import { Job } from "./pages/driver/Job";
import { Landing } from "./pages/Landing";

// Brings the map library with it, which no other page needs.
const OrderPage = lazy(() => import("./pages/customer/OrderPage"));

function Only({ role }: { role: Role }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return (
    <Suspense>
      <Shell />
    </Suspense>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<SignIn />} />
      <Route path="/register" element={<Register />} />
      <Route path="/verify" element={<VerifyEmail />} />
      <Route path="/forgot" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<Shell />}>
        <Route path="/order" element={<NewOrder />} />
      </Route>
      <Route element={<Only role="USER" />}>
        <Route path="/app" element={<CustomerHome />} />
        <Route path="/app/orders/:id" element={<OrderPage />} />
        <Route path="/app/profile" element={<Profile />} />
      </Route>
      <Route element={<Only role="DRIVER" />}>
        <Route path="/driver" element={<Jobs />} />
        <Route path="/driver/jobs/:id" element={<Job />} />
      </Route>
      <Route element={<Only role="ADMIN" />}>
        <Route path="/admin" element={<AdminBoard />} />
        <Route path="/admin/orders" element={<AdminOrders />} />
        <Route path="/admin/users" element={<AdminUsers />} />
        <Route path="/admin/stock" element={<AdminStock />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
