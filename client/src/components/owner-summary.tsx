import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Download, FileText, Table } from "lucide-react";
import { type MaintenanceTask, type Report, type CarwashCode } from "@shared/schema";
import { ExportService } from "@/lib/export-utils";
import { useToast } from "@/hooks/use-toast";

interface OwnerSummaryProps {
  onNavigateToMaintenance: (filter: 'completed' | 'pending') => void;
  onNavigateToReports: () => void;
  onNavigateToCodes: () => void;
}

export default function OwnerSummary({ onNavigateToMaintenance, onNavigateToReports, onNavigateToCodes }: OwnerSummaryProps) {
  const { toast } = useToast();
  const { data: tasks, isLoading: tasksLoading } = useQuery<MaintenanceTask[]>({
    queryKey: ["/api/tasks"],
  });

  const { data: reports, isLoading: reportsLoading } = useQuery<Report[]>({
    queryKey: ["/api/reports"],
  });

  const { data: codes, isLoading: codesLoading } = useQuery<CarwashCode[]>({
    queryKey: ["/api/codes"],
  });

  // Calculate maintenance task counts
  const maintenanceTasks = tasks?.filter(task => task.category === "Maintenance") || [];
  const completedTasks = maintenanceTasks.filter(task => task.completedAt !== null);
  const pendingTasks = maintenanceTasks.filter(task => task.completedAt === null);

  // Calculate rewash counts by wash type
  const rewashReports = reports?.filter(report => report.type === "rewash") || [];
  const rewashCounts = {
    ultimate: 0,
    deluxe: 0,
    basic: 0,
  };

  rewashReports.forEach(report => {
    const content = report.content as any;
    if (content.carwashPurchased === "Ultimate Carwash") {
      rewashCounts.ultimate++;
    } else if (content.carwashPurchased === "Deluxe Carwash") {
      rewashCounts.deluxe++;
    } else if (content.carwashPurchased === "Basic Carwash") {
      rewashCounts.basic++;
    }
  });

  // Calculate repair counts from reports
  const repairReports = reports?.filter(report => report.type === "repairs") || [];
  const pendingRepairs = repairReports.filter(report => report.status === "pending");
  const completedRepairs = repairReports.filter(report => report.status === "completed");
  
  // Calculate code counts by wash type and status (exclude archived)
  const now = new Date();
  const codeStats = {
    ultimate: { valid: 0, used: 0, expired: 0 },
    deluxe: { valid: 0, used: 0, expired: 0 },
    basic: { valid: 0, used: 0, expired: 0 },
  };

  codes?.forEach(code => {
    // Skip archived codes - only count active and used codes
    if (code.status === "archived") return;
    
    const type = code.type as keyof typeof codeStats;
    if (code.status === "used") {
      codeStats[type].used++;
    } else if (code.status === "active") {
      if (new Date(code.expiresAt) <= now) {
        codeStats[type].expired++;
      } else {
        codeStats[type].valid++;
      }
    }
  });

  const isLoading = tasksLoading || reportsLoading || codesLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* General Maintenance Section */}
      <div>
        <h3 className="text-xl font-semibold mb-4" data-testid="text-general-maintenance-title">
          General Maintenance
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card 
            className="cursor-pointer hover:shadow-md transition-shadow" 
            onClick={() => onNavigateToMaintenance('completed')}
            data-testid="card-maintenance-completed"
          >
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Completed Tasks</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600" data-testid="text-completed-count">
                {completedTasks.length}
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                Click to view completed tasks
              </p>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer hover:shadow-md transition-shadow" 
            onClick={() => onNavigateToMaintenance('pending')}
            data-testid="card-maintenance-pending"
          >
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Pending Tasks</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-orange-600" data-testid="text-pending-count">
                {pendingTasks.length}
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                Click to view pending tasks
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Reports Dashboard Section */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <h3 className="text-xl font-semibold" data-testid="text-reports-dashboard-title">
            Reports Dashboard - Rewash Data
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (reports && reports.length > 0) {
                  ExportService.exportReportsPDF(reports);
                  toast({ title: "Export started", description: "Reports PDF is downloading..." });
                } else {
                  toast({ title: "No data", description: "No reports available to export", variant: "destructive" });
                }
              }}
              data-testid="button-export-reports-pdf"
            >
              <FileText className="w-4 h-4 mr-2" />
              Export PDF
            </Button>
            <Button
              variant="outline" 
              size="sm"
              onClick={() => {
                if (reports && reports.length > 0) {
                  ExportService.exportReportsExcel(reports);
                  toast({ title: "Export started", description: "Reports Excel file is downloading..." });
                } else {
                  toast({ title: "No data", description: "No reports available to export", variant: "destructive" });
                }
              }}
              data-testid="button-export-reports-excel"
            >
              <Table className="w-4 h-4 mr-2" />
              Export Excel
            </Button>
            <button
              onClick={onNavigateToReports}
              className="text-sm text-blue-600 hover:text-blue-800 underline ml-2"
              data-testid="button-view-reports"
            >
              View All Reports →
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card data-testid="card-rewash-ultimate">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center justify-between">
                Ultimate Rewashes
                <Badge variant="secondary">Premium</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600" data-testid="text-ultimate-rewash-count">
                {rewashCounts.ultimate}
              </div>
              <p className="text-sm text-muted-foreground mt-1">Total rewash requests</p>
            </CardContent>
          </Card>

          <Card data-testid="card-rewash-deluxe">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center justify-between">
                Deluxe Rewashes
                <Badge variant="secondary">Standard</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-600" data-testid="text-deluxe-rewash-count">
                {rewashCounts.deluxe}
              </div>
              <p className="text-sm text-muted-foreground mt-1">Total rewash requests</p>
            </CardContent>
          </Card>

          <Card data-testid="card-rewash-basic">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center justify-between">
                Basic Rewashes
                <Badge variant="secondary">Basic</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-teal-600" data-testid="text-basic-rewash-count">
                {rewashCounts.basic}
              </div>
              <p className="text-sm text-muted-foreground mt-1">Total rewash requests</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Repairs Summary Section */}
      <div>
        <h3 className="text-xl font-semibold mb-4" data-testid="text-repairs-summary-title">
          Repairs Summary
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card data-testid="card-repairs-pending">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Pending Repairs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-orange-600" data-testid="text-pending-repairs-count">
                {pendingRepairs.length}
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                Repairs awaiting completion
              </p>
            </CardContent>
          </Card>

          <Card data-testid="card-repairs-completed">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Completed Repairs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600" data-testid="text-completed-repairs-count">
                {completedRepairs.length}
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                Repairs successfully completed
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Code Database Section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-semibold" data-testid="text-code-database-title">
            Code Database
          </h3>
          <button
            onClick={onNavigateToCodes}
            className="text-sm text-blue-600 hover:text-blue-800 underline"
            data-testid="button-view-codes"
          >
            Manage Codes →
          </button>
        </div>
        <div className="grid gap-6">
          {/* Ultimate Codes */}
          <Card data-testid="card-codes-ultimate">
            <CardHeader>
              <CardTitle className="text-lg flex items-center justify-between">
                Ultimate Codes
                <Badge variant="secondary">Premium</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600" data-testid="text-ultimate-valid-count">
                    {codeStats.ultimate.valid}
                  </div>
                  <p className="text-sm text-muted-foreground">Valid</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600" data-testid="text-ultimate-used-count">
                    {codeStats.ultimate.used}
                  </div>
                  <p className="text-sm text-muted-foreground">Used</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600" data-testid="text-ultimate-expired-count">
                    {codeStats.ultimate.expired}
                  </div>
                  <p className="text-sm text-muted-foreground">Expired</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Deluxe Codes */}
          <Card data-testid="card-codes-deluxe">
            <CardHeader>
              <CardTitle className="text-lg flex items-center justify-between">
                Deluxe Codes
                <Badge variant="secondary">Standard</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600" data-testid="text-deluxe-valid-count">
                    {codeStats.deluxe.valid}
                  </div>
                  <p className="text-sm text-muted-foreground">Valid</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600" data-testid="text-deluxe-used-count">
                    {codeStats.deluxe.used}
                  </div>
                  <p className="text-sm text-muted-foreground">Used</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600" data-testid="text-deluxe-expired-count">
                    {codeStats.deluxe.expired}
                  </div>
                  <p className="text-sm text-muted-foreground">Expired</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Basic Codes */}
          <Card data-testid="card-codes-basic">
            <CardHeader>
              <CardTitle className="text-lg flex items-center justify-between">
                Basic Codes
                <Badge variant="secondary">Basic</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600" data-testid="text-basic-valid-count">
                    {codeStats.basic.valid}
                  </div>
                  <p className="text-sm text-muted-foreground">Valid</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600" data-testid="text-basic-used-count">
                    {codeStats.basic.used}
                  </div>
                  <p className="text-sm text-muted-foreground">Used</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600" data-testid="text-basic-expired-count">
                    {codeStats.basic.expired}
                  </div>
                  <p className="text-sm text-muted-foreground">Expired</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}