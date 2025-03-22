import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/hooks/use-auth";
import { ToastProvider } from "@/hooks/use-toast";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import { AppLayout } from "@/components/layout/app-layout";
import ReportsDashboard from "@/components/reports/reports-dashboard";
import UserManagement from "@/components/users/user-management";
import CodeManagement from "@/components/codes/code-management";
import RewashForm from "@/components/reports/rewash-form";
import SelfServeForm from "@/components/reports/self-serve-form";
import RepairsForm from "@/components/reports/repairs-form";
import Checklist from "@/components/maintenance/checklist";
import SiteMaintenance from "@/components/maintenance/site-maintenance";
import { ProtectedRoute } from "./lib/protected-route";
import { DailyCountForm } from "@/components/dailyCountForm";
import { CustomerFeedbackForm } from "@/components/customerFeedbackForm";

function Router() {
  return (
    <Switch>
      <Route path="/auth" component={AuthPage} />
      <ProtectedRoute 
        path="/" 
        component={() => (
          <AppLayout>
            <ReportsDashboard />
          </AppLayout>
        )} 
      />
      <ProtectedRoute 
        path="/reports" 
        component={() => (
          <AppLayout>
            <ReportsDashboard />
          </AppLayout>
        )} 
      />
      <ProtectedRoute 
        path="/reports/rewash" 
        component={() => (
          <AppLayout>
            <RewashForm />
          </AppLayout>
        )} 
      />
      <ProtectedRoute 
        path="/reports/self-serve" 
        component={() => (
          <AppLayout>
            <SelfServeForm />
          </AppLayout>
        )} 
      />
      <ProtectedRoute 
        path="/reports/repairs" 
        component={() => (
          <AppLayout>
            <RepairsForm />
          </AppLayout>
        )} 
      />
      <ProtectedRoute 
        path="/maintenance" 
        component={() => (
          <AppLayout>
            <Checklist />
          </AppLayout>
        )} 
      />
      <ProtectedRoute 
        path="/daily-count" 
        component={() => (
          <AppLayout>
            <DailyCountForm />
          </AppLayout>
        )} 
      />
      <ProtectedRoute 
        path="/customer-feedback" 
        component={() => (
          <AppLayout>
            <CustomerFeedbackForm />
          </AppLayout>
        )} 
      />
      <ProtectedRoute 
        path="/codes" 
        component={() => (
          <AppLayout>
            <CodeManagement />
          </AppLayout>
        )} 
      />
      <ProtectedRoute 
        path="/site-maintenance" 
        component={() => (
          <AppLayout>
            <SiteMaintenance />
          </AppLayout>
        )} 
      />
      <ProtectedRoute 
        path="/users" 
        component={() => (
          <AppLayout>
            <UserManagement />
          </AppLayout>
        )} 
      />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <Router />
          <Toaster />
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;