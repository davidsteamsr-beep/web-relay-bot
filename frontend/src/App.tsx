import { useContext } from "react";
import { Screen } from "./lib/screen";
import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { useAuth } from "./store/AuthContext";
import { GatePage } from "./pages/GatePage";
import { NewUserGate } from "./pages/NewUserGate";
import { ProfilePage } from "./pages/shared/ProfilePage";
import { AdminDashboard } from "./pages/admin/AdminDashboard";
import { AdminUsers } from "./pages/admin/AdminUsers";
import { AdminUserDetail } from "./pages/admin/AdminUserDetail";
import { AdminPublications } from "./pages/admin/AdminPublications";
import { AdminLeads } from "./pages/admin/AdminLeads";
import { AdminBases } from "./pages/admin/AdminBases";
import { AdminLeadStats } from "./pages/admin/AdminLeadStats";
import { AdminReferrals } from "./pages/admin/AdminReferrals";
import { AdminMore } from "./pages/admin/AdminMore";
import { AdminActivity } from "./pages/admin/AdminActivity";
import { AdminSettings } from "./pages/admin/AdminSettings";
import { ExecutorHome } from "./pages/executor/ExecutorHome";
import { ExecutorPublications } from "./pages/executor/ExecutorPublications";
import { SubmitWork } from "./pages/executor/SubmitWork";
import { ExecutorReferral } from "./pages/executor/ExecutorReferral";
import { ManagerHome } from "./pages/manager/ManagerHome";
import { ManagerBase } from "./pages/manager/ManagerBase";
import { ManagerLeads } from "./pages/manager/ManagerLeads";
import { ManagerReferral } from "./pages/manager/ManagerReferral";

/** Сколько сплеш держится на экране, даже если сессия уже поднялась. */
const SPLASH_MIN_MS = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1850;

/** Мягкий разгон: сначала почти незаметно, к концу — уверенно. */
const GLIDE = [0.16, 1, 0.3, 1] as const;

/* Сплеш уходит медленно и чуть наезжает на камеру, приложение
   проявляется следом — получается смена плана, а не склейка. */
const gateScreen: Variants = {
  initial: { opacity: 1 },
  animate: { opacity: 1, transition: { duration: 0.3 } },
  exit: {
    opacity: 0,
    scale: 1.05,
    transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] },
  },
};

const appScreen: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: { duration: 0.22, ease: GLIDE },
  },
  exit: { opacity: 0, transition: { duration: 0.3, ease: "easeIn" } },
};

function AdminRoutes() {
  return (
    <Routes location={useContext(Screen).location}>
      <Route path="/" element={<AdminDashboard />} />
      <Route path="/users" element={<AdminUsers />} />
      <Route path="/users/:id" element={<AdminUserDetail />} />
      <Route path="/publications" element={<AdminPublications />} />
      <Route path="/leads" element={<AdminLeads />} />
      <Route path="/bases" element={<AdminBases />} />
      <Route path="/lead-stats" element={<AdminLeadStats />} />
      <Route path="/referrals" element={<AdminReferrals />} />
      <Route path="/more" element={<AdminMore />} />
      <Route path="/activity" element={<AdminActivity />} />
      <Route path="/settings" element={<AdminSettings />} />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function ExecutorRoutes() {
  return (
    <Routes location={useContext(Screen).location}>
      <Route path="/" element={<ExecutorHome />} />
      <Route path="/publications" element={<ExecutorPublications />} />
      <Route path="/submit" element={<SubmitWork />} />
      <Route path="/referral" element={<ExecutorReferral />} />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function ManagerRoutes() {
  return (
    <Routes location={useContext(Screen).location}>
      <Route path="/" element={<ManagerHome />} />
      <Route path="/base" element={<ManagerBase />} />
      <Route path="/leads" element={<ManagerLeads />} />
      <Route path="/referral" element={<ManagerReferral />} />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  const { status, user, error, retry } = useAuth();
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setBooted(true), SPLASH_MIN_MS);
    return () => window.clearTimeout(timer);
  }, []);

  let screen = "gate";
  let content: ReactNode = null;

  if (status === "ready" && user) {
    if (user.role === "NEW") {
      screen = "new";
      content = <NewUserGate />;
    } else {
      screen = "app";
      content = (
        <AppShell key={user.id + ":" + user.role}>
          {user.role === "ADMIN" ? (
            <AdminRoutes />
          ) : user.role === "EXECUTOR" ? (
            <ExecutorRoutes />
          ) : (
            <ManagerRoutes />
          )}
        </AppShell>
      );
    }
  }

  return (
    <>
      {screen !== "gate" && (
        <motion.div
          key={screen}
          variants={appScreen}
          initial="initial"
          animate="animate"
          exit="exit"
          className="w-full min-h-[100dvh]"
        >
          {content}
        </motion.div>
      )}
      <AnimatePresence>
        {(!booted || screen === "gate") && (
          <motion.div key="gate" className="fixed inset-0 z-[200] bg-black" variants={gateScreen}
            initial="initial" animate="animate" exit="exit">
            <GatePage error={error} onRetry={retry} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
