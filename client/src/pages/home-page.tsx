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

export default function HomePage() {
  const { user } = useAuth();
  const isOwner = user?.role === "owner";

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto px-4 py-6">
        <Navigation />
        <main className="mt-6">
          <Tabs defaultValue="rewash">
            <TabsList>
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
                  <Tabs defaultValue="users">
                    <TabsList className="mb-4">
                      <TabsTrigger value="users">Users</TabsTrigger>
                      <TabsTrigger value="maintenance">Site Maintenance</TabsTrigger>
                    </TabsList>

                    <TabsContent value="users">
                      <UserManagement />
                    </TabsContent>
                    <TabsContent value="maintenance">
                      <div className="space-y-6">
                        <SiteMaintenance />
                        <Checklist />
                      </div>
                    </TabsContent>
                  </Tabs>
                </TabsContent>
              </>
            )}
          </Tabs>
        </main>
      </div>
    </div>
  );
}