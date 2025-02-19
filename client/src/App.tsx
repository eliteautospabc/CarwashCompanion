import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import { AppLayout } from "@/components/layout/app-layout";
import ReportsDashboard from "@/components/reports/reports-dashboard";
import UserManagement from "@/components/users/user-management";
import CodeManagement from "@/components/codes/code-management";
import { ProtectedRoute } from "./lib/protected-route";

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
        path="/users" 
        component={() => (
          <AppLayout>
            <UserManagement />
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
        path="/submit-report" 
        component={() => (
          <AppLayout>
            <div className="space-y-6">
              <h1 className="text-2xl font-bold">Submit Report</h1>
              {/* Report submission forms will be added here */}
            </div>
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
      <AuthProvider>
        <Router />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;