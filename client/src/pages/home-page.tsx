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
import ProblemsForm from "@/components/reports/problems-form";
import SelfServeForm from "@/components/reports/self-serve-form";
import RepairsForm from "@/components/reports/repairs-form";
import Checklist from "@/components/maintenance/checklist";
import UserManagement from "@/components/users/user-management";
import { type Report, type CarwashCode } from "@shared/schema";
import ReportsDashboard from "@/components/reports/reports-dashboard";

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto px-4 py-6">
        <Navigation />
        <main className="mt-6">
          {user?.role === "owner" ? (
            <OwnerDashboard />
          ) : (
            <StaffDashboard />
          )}
        </main>
      </div>
    </div>
  );
}

function StaffDashboard() {
  return (
    <Tabs defaultValue="rewash">
      <TabsList className="w-full justify-start">
        <TabsTrigger value="rewash">Re-Wash</TabsTrigger>
        <TabsTrigger value="problems">Problems</TabsTrigger>
        <TabsTrigger value="self-serve">Self-Serve/Vacuum</TabsTrigger>
        <TabsTrigger value="repairs">Repairs</TabsTrigger>
        <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
      </TabsList>
      <TabsContent value="rewash">
        <RewashForm />
      </TabsContent>
      <TabsContent value="problems">
        <ProblemsForm />
      </TabsContent>
      <TabsContent value="self-serve">
        <SelfServeForm />
      </TabsContent>
      <TabsContent value="repairs">
        <RepairsForm />
      </TabsContent>
      <TabsContent value="maintenance">
        <Checklist />
      </TabsContent>
    </Tabs>
  );
}

function OwnerDashboard() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Owner Account (Reports & Management)</h1>

      <Tabs defaultValue="reports">
        <TabsList>
          <TabsTrigger value="reports">Reports Dashboard</TabsTrigger>
          <TabsTrigger value="users">User Management</TabsTrigger>
        </TabsList>

        <TabsContent value="reports">
          <ReportsDashboard />
        </TabsContent>

        <TabsContent value="users">
          <UserManagement />
        </TabsContent>
      </Tabs>
    </div>
  );
}