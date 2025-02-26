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
import React from 'react';

export default function HomePage() {
  const { user } = useAuth();
  const isOwner = user?.role === "owner";

  // Initialize tasks if they don't exist
  const initializeTasks = async () => {
    if (isOwner) {
      try {
        await fetch('/api/tasks/initialize', {
          method: 'POST',
          credentials: 'include'
        });
      } catch (error) {
        console.error('Failed to initialize tasks:', error);
      }
    }
  };

  // Call initializeTasks when the component mounts
  React.useEffect(() => {
    initializeTasks();
  }, [isOwner]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto px-4 py-6">
        <Navigation />
        <main className="mt-6">
          <Tabs defaultValue="maintenance">
            <TabsList className="w-full flex flex-wrap gap-2">
              <TabsTrigger value="maintenance">General Maintenance</TabsTrigger>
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