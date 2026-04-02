import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { AppProvider } from "./contexts/AppContext";
import DashboardLayout from "./components/DashboardLayout";
import DashboardPage from "./pages/DashboardPage";
import PlayersPage from "./pages/PlayersPage";
import FinancePage from "./pages/FinancePage";
import SalaryCapPage from "./pages/SalaryCapPage";
import PointsPage from "./pages/PointsPage";
import InventoryPage from "./pages/InventoryPage";
import VolunteersPage from "./pages/VolunteersPage";
import LoginPage from "./pages/LoginPage";
import NotFound from "./pages/NotFound";

// ── Authenticated shell ────────────────────────────────────────────────────
// Rendered only when a club is logged in.
// AppProvider receives the clubId so it loads/saves the correct workspace.

function AuthenticatedApp() {
  const { currentClubId } = useAuth();

  // currentClubId is guaranteed non-null here (guarded by AppShell below)
  return (
    <AppProvider clubId={currentClubId!}>
      <TooltipProvider>
        <Toaster />
        <DashboardLayout>
          <Switch>
            <Route path="/"            component={DashboardPage} />
            <Route path="/players"     component={PlayersPage} />
            <Route path="/finance"     component={FinancePage} />
            <Route path="/salary-cap"  component={SalaryCapPage} />
            <Route path="/points"      component={PointsPage} />
            <Route path="/inventory"   component={InventoryPage} />
            <Route path="/volunteers"  component={VolunteersPage} />
            <Route component={NotFound} />
          </Switch>
        </DashboardLayout>
      </TooltipProvider>
    </AppProvider>
  );
}

// ── App shell: shows login or authenticated app ────────────────────────────

function AppShell() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return (
      <TooltipProvider>
        <Toaster />
        <LoginPage />
      </TooltipProvider>
    );
  }

  return <AuthenticatedApp />;
}

// ── Root ───────────────────────────────────────────────────────────────────

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
