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
import React from 'react';
import TaskAnalytics from "@/components/maintenance/task-analytics";

export default function HomePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isOwner = user?.role === "owner";

  const initializeTasks = async () => {
    if (isOwner) {
      try {
        console.log("Attempting to initialize tasks...");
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
        console.log("Tasks initialization response:", data);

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

  // Add debugging for owner role
  console.log('Current user role:', user?.role);
  console.log('Is owner:', isOwner);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto px-4 py-6">
        <Navigation />
        <main className="mt-6">
          <Tabs defaultValue="maintenance" className="space-y-4">
            <TabsList className="w-full flex flex-wrap gap-2">
              <TabsTrigger value="maintenance">General Maintenance</TabsTrigger>
              {user && isOwner && <TabsTrigger value="task-analytics">Task Analytics</TabsTrigger>}
              <TabsTrigger value="rewash">Re-Wash</TabsTrigger>
              <TabsTrigger value="self-serve">Self-Serve/Vacuum</TabsTrigger>
              <TabsTrigger value="repairs">Repairs</TabsTrigger>
              {isOwner && (
                <>
                  <TabsTrigger value="reports">Reports</TabsTrigger>
                  <TabsTrigger value="users">User Management</TabsTrigger>
                </>
              )}
            </TabsList>

            <TabsContent value="maintenance" className="space-y-6">
              <Checklist />
              {isOwner && <SiteMaintenance />}
            </TabsContent>

            {user && isOwner && (
              <TabsContent value="task-analytics" className="space-y-6">
                <TaskAnalytics />
              </TabsContent>
            )}

            <TabsContent value="rewash">
              <RewashForm />
            </TabsContent>
            <TabsContent value="self-serve">
              <SelfServeForm />
            </TabsContent>
            <TabsContent value="repairs">
              <RepairsForm />
            </TabsContent>
            {isOwner && (
              <>
                <TabsContent value="reports">
                  <ReportsDashboard />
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