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
  const { data: reports = [], isLoading: reportsLoading } = useQuery<Report[]>({
    queryKey: ["/api/reports"],
  });

  const { data: codes = [], isLoading: codesLoading } = useQuery<CarwashCode[]>({
    queryKey: ["/api/codes"],
  });

  if (reportsLoading || codesLoading) {
    return (
      <div className="grid gap-6">
        <Card className="p-6">
          <Loader2 className="h-8 w-8 animate-spin mx-auto" />
        </Card>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <UserManagement />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Recent Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {reports.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">
                  No reports found
                </p>
              ) : (
                reports.slice(0, 5).map((report) => (
                  <div key={report.id} className="flex items-center justify-between border-b pb-2">
                    <div>
                      <p className="font-medium capitalize">{report.type}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(report.dateTime).toLocaleString()}
                      </p>
                      <p className="text-sm mt-1 line-clamp-2">
                        {report.content.description}
                      </p>
                    </div>
                    <Badge variant={report.status === "pending" ? "secondary" : "default"}>
                      {report.status}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active Codes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {!codes.length ? (
                <p className="text-muted-foreground text-center py-4">
                  No active codes
                </p>
              ) : (
                codes
                  .filter((code) => code.status === 'active')
                  .slice(0, 5)
                  .map((code) => (
                    <div key={code.id} className="flex items-center justify-between border-b pb-2">
                      <div>
                        <p className="font-medium">{code.code}</p>
                        <p className="text-sm text-muted-foreground capitalize">
                          {code.type}
                        </p>
                      </div>
                      <p className="text-sm">
                        Expires: {code.expiresAt ? new Date(code.expiresAt).toLocaleDateString() : 'Never'}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}