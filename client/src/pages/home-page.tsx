import React from 'react';
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import Header from "@/components/layout/header";
import Navigation from "@/components/layout/navigation";
import RewashForm from "@/components/reports/rewash-form";
import SelfServeForm from "@/components/reports/self-serve-form";
import RepairsForm from "@/components/reports/repairs-form";
import Checklist from "@/components/maintenance/checklist";
import UserManagement from "@/components/users/user-management";
import { type Report, type CarwashCode } from "@shared/schema";
import ReportsDashboard from "@/components/reports/reports-dashboard";
import SiteMaintenance from "@/components/maintenance/site-maintenance";
import { useToast } from "@/hooks/use-toast";
import TaskAnalytics from "@/components/maintenance/task-analytics";
import { DailyCountForm } from "@/components/dailyCountForm";
import { CustomerFeedbackForm } from "@/components/customerFeedbackForm";
import OwnerSummary from "@/components/owner-summary";
import CodeManagement from "@/components/codes/code-management";

export default function HomePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isOwner = user?.role === "owner";
  const [activeTab, setActiveTab] = React.useState<string>("");
  const [maintenanceFilter, setMaintenanceFilter] = React.useState<'completed' | 'pending' | 'all'>('all');
  
  // Set initial tab when user loads
  React.useEffect(() => {
    if (user && !activeTab) {
      setActiveTab(isOwner ? "owner-summary" : "maintenance");
    }
  }, [user, isOwner, activeTab]);

  const initializeTasks = async () => {
    if (isOwner) {
      try {
        const response = await fetch('/api/tasks/initialize', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to initialize tasks');
        }

        const data = await response.json();
        toast({
          title: "Tasks Initialized",
          description: "Maintenance tasks have been set up successfully.",
        });
      } catch (error: any) {
        console.error('Failed to initialize tasks:', error);
        toast({
          title: "Error",
          description: error.message || "Failed to initialize maintenance tasks. Please try again.",
          variant: "destructive",
        });
      }
    }
  };

  React.useEffect(() => {
    initializeTasks();
  }, [isOwner]);

  // Navigation functions for OwnerSummary
  const handleNavigateToMaintenance = (filter: 'completed' | 'pending') => {
    setMaintenanceFilter(filter);
    setActiveTab("maintenance");
  };

  const handleNavigateToReports = () => {
    setActiveTab("reports");
  };

  const handleNavigateToCodes = () => {
    setActiveTab("codes");
  };

  // Show loading state if user is not loaded yet or activeTab is not set
  if (!user || !activeTab) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-6">
          <Navigation />
          <main className="mt-6">
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto px-4 py-6">
        <Navigation />
        <main className="mt-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="w-full flex flex-wrap gap-2">
              {isOwner && (
                <TabsTrigger value="owner-summary">Owner Summary</TabsTrigger>
              )}
              <TabsTrigger value="maintenance">Site Maintenance</TabsTrigger>
              <TabsTrigger value="rewash">Re-Wash</TabsTrigger>
              <TabsTrigger value="self-serve">Self-Serve/Vacuum</TabsTrigger>
              <TabsTrigger value="repairs">Repairs</TabsTrigger>
              <TabsTrigger value="daily-count">Daily Count</TabsTrigger>
              <TabsTrigger value="customer-feedback">Customer Feedback</TabsTrigger>
              {isOwner && (
                <>
                  <TabsTrigger value="task-analytics">Task Analytics</TabsTrigger>
                  <TabsTrigger value="reports">Reports Dashboard</TabsTrigger>
                  <TabsTrigger value="codes">Code Management</TabsTrigger>
                  <TabsTrigger value="users">User Management</TabsTrigger>
                </>
              )}
            </TabsList>

            {isOwner && (
              <TabsContent value="owner-summary" className="space-y-6">
                <h2 className="text-2xl font-bold">Owner Summary Dashboard</h2>
                <OwnerSummary 
                  onNavigateToMaintenance={handleNavigateToMaintenance}
                  onNavigateToReports={handleNavigateToReports}
                  onNavigateToCodes={handleNavigateToCodes}
                />
              </TabsContent>
            )}

            <TabsContent value="maintenance" className="space-y-6">
              <h2 className="text-2xl font-bold">Site Maintenance</h2>
              <Checklist statusFilter={maintenanceFilter} />
              {isOwner && <SiteMaintenance />}
            </TabsContent>

            <TabsContent value="rewash">
              <RewashForm />
            </TabsContent>

            <TabsContent value="self-serve">
              <SelfServeForm />
            </TabsContent>

            <TabsContent value="repairs">
              <RepairsForm />
            </TabsContent>

            <TabsContent value="daily-count" className="space-y-6">
              <h2 className="text-2xl font-bold">Daily Count</h2>
              <DailyCountForm />
            </TabsContent>

            <TabsContent value="customer-feedback" className="space-y-6">
              <h2 className="text-2xl font-bold">Customer Feedback</h2>
              <CustomerFeedbackForm />
            </TabsContent>

            {/* Owner-specific content */}
            {isOwner && (
              <>
                <TabsContent value="task-analytics" className="space-y-6">
                  <TaskAnalytics />
                </TabsContent>

                <TabsContent value="reports">
                  <ReportsDashboard />
                </TabsContent>

                <TabsContent value="codes" className="space-y-6">
                  <h2 className="text-2xl font-bold">Code Management</h2>
                  <CodeManagement />
                </TabsContent>

                <TabsContent value="users">
                  <UserManagement />
                </TabsContent>
              </>
            )}
          </Tabs>
        </main>
      </div>
    </div>
  );
}