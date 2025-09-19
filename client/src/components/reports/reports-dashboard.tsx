import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useState, useEffect } from "react";
import { type Report } from "@shared/schema";
import {
  Calendar,
  Filter,
  Download,
  CheckCircle2,
  AlertCircle,
  Thermometer,
  Trash2,
  Eye,
  Archive,
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function ReportsDashboard() {
  const [filter, setFilter] = useState({
    category: "all",
    status: "all",
    search: "",
    startDate: "",
    endDate: "",
    includeArchived: false,
  });
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const { toast } = useToast();

  const { data: fetchedReports = [], isError } = useQuery<Report[]>({
    queryKey: ["/api/reports"],
  });

  // Temporary mock data while database is reconnecting
  const mockReports: Report[] = [
    {
      id: 1,
      type: "rewash",
      userId: 3,
      dateTime: new Date(),
      status: "pending",
      content: {
        description: "Customer needs rewash due to soap residue",
        priority: "high"
      },
      temperature: 22
    },
    {
      id: 2,
      type: "self-serve",
      userId: 2,
      dateTime: new Date(Date.now() - 1000 * 60 * 30),
      status: "completed",
      content: {
        description: "Vacuum issue at stall 3",
        stallNumbers: [3],
        priority: "medium"
      },
      temperature: 18
    },
    {
      id: 3,
      type: "repairs",
      userId: 1,
      dateTime: new Date(Date.now() - 1000 * 60 * 60 * 2),
      status: "pending",
      content: {
        description: "Pressure washer malfunction in bay 2",
        estimatedCost: 150,
        priority: "urgent"
      },
      temperature: 20
    }
  ];

  // Seed cache with mock data in error mode to enable optimistic updates
  useEffect(() => {
    if (isError && !queryClient.getQueryData(["/api/reports"])) {
      queryClient.setQueryData(["/api/reports"], mockReports);
    }
  }, [isError]);

  // Use mock data only when there's a database error, but prefer cached data for optimistic updates
  const cachedReports = queryClient.getQueryData(["/api/reports"]) as Report[] | undefined;
  const reports = isError ? (cachedReports ?? mockReports) : fetchedReports;

  // Archive mutation with optimistic updates
  const archiveMutation = useMutation({
    mutationFn: async (reportId: number) => {
      if (isError) {
        // Mock mode - simulate success
        return Promise.resolve({ ok: true });
      }
      return apiRequest(`/api/reports/${reportId}/archive`, "POST");
    },
    onMutate: async (reportId: number) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["/api/reports"] });
      
      // Snapshot the previous value
      const previousReports = queryClient.getQueryData(["/api/reports"]);
      
      // Optimistically update to archived status
      queryClient.setQueryData(["/api/reports"], (old: Report[] | undefined) => {
        if (!old) return [];
        return old.map(report => 
          report.id === reportId ? { ...report, status: "archived" as const } : report
        );
      });
      
      return { previousReports };
    },
    onError: (err, reportId, context) => {
      // Rollback on error
      if (context?.previousReports) {
        queryClient.setQueryData(["/api/reports"], context.previousReports);
      }
      toast({ title: "Failed to archive report", variant: "destructive" });
    },
    onSuccess: () => {
      toast({ title: "Report archived successfully" });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
    },
  });

  // Delete mutation with optimistic updates
  const deleteMutation = useMutation({
    mutationFn: async (reportId: number) => {
      if (isError) {
        // Mock mode - simulate success
        return Promise.resolve({ ok: true });
      }
      return apiRequest(`/api/reports/${reportId}`, "DELETE");
    },
    onMutate: async (reportId: number) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["/api/reports"] });
      
      // Snapshot the previous value
      const previousReports = queryClient.getQueryData(["/api/reports"]);
      
      // Optimistically remove the report
      queryClient.setQueryData(["/api/reports"], (old: Report[] | undefined) => {
        if (!old) return [];
        return old.filter(report => report.id !== reportId);
      });
      
      return { previousReports };
    },
    onError: (err, reportId, context) => {
      // Rollback on error
      if (context?.previousReports) {
        queryClient.setQueryData(["/api/reports"], context.previousReports);
      }
      toast({ title: "Failed to delete report", variant: "destructive" });
    },
    onSuccess: () => {
      toast({ title: "Report deleted successfully" });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
    },
  });

  // Filter reports based on criteria
  const filteredReports = reports.filter((report) => {
    // Exclude archived reports unless specifically requested
    if (!filter.includeArchived && report.status === "archived") return false;
    if (filter.category !== "all" && report.type !== filter.category) return false;
    if (filter.status !== "all" && report.status !== filter.status) return false;
    if (filter.search && !(report.content as any).description?.toLowerCase().includes(filter.search.toLowerCase())) return false;
    if (filter.startDate && new Date(report.dateTime) < new Date(filter.startDate)) return false;
    if (filter.endDate && new Date(report.dateTime) > new Date(filter.endDate)) return false;
    return true;
  });

  // Calculate dashboard metrics
  const metrics = {
    totalToday: reports.filter(r => 
      new Date(r.dateTime).toDateString() === new Date().toDateString()
    ).length,
    pendingCount: reports.filter(r => r.status === "pending").length,
    completedCount: reports.filter(r => r.status === "completed").length,
    byCategory: reports.reduce((acc: Record<string, number>, r) => {
      acc[r.type] = (acc[r.type] || 0) + 1;
      return acc;
    }, {}),
  };

  const exportReports = (format: "pdf" | "excel" | "csv") => {
    console.log("Exporting as " + format);
  };

  // Status update mutation with optimistic updates
  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      if (isError) {
        // Mock mode - simulate success
        return Promise.resolve({ ok: true });
      }
      return apiRequest(`/api/reports/${id}/status`, "PATCH", { status });
    },
    onMutate: async ({ id, status }: { id: number; status: string }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["/api/reports"] });
      
      // Snapshot the previous value
      const previousReports = queryClient.getQueryData(["/api/reports"]);
      
      // Optimistically update the status
      queryClient.setQueryData(["/api/reports"], (old: Report[] | undefined) => {
        if (!old) return [];
        return old.map(report => 
          report.id === id ? { ...report, status: status as any } : report
        );
      });
      
      return { previousReports };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousReports) {
        queryClient.setQueryData(["/api/reports"], context.previousReports);
      }
      toast({ title: "Failed to update status", variant: "destructive" });
    },
    onSuccess: () => {
      toast({ title: "Status updated successfully" });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
    },
  });

  const handleStatusUpdate = (reportId: number, checked: boolean) => {
    const newStatus = checked ? "completed" : "pending";
    statusMutation.mutate({ id: reportId, status: newStatus });
  };

  const getStatusVariant = (status: string) => {
    if (status === "pending") return "secondary";
    if (status === "archived") return "outline";
    return "default";
  };

  return (
    <div className="space-y-6">
      {/* Metrics Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Reports Today</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.totalToday}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Pending Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.pendingCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Completed Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.completedCount}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Reports</CardTitle>
            <div className="flex items-center space-x-2">
              <Button variant="outline" onClick={() => exportReports("pdf")}>
                <Download className="h-4 w-4 mr-2" />
                Export PDF
              </Button>
              <Button variant="outline" onClick={() => exportReports("excel")}>
                <Download className="h-4 w-4 mr-2" />
                Export Excel
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 mb-4">
            <div className="flex-1 min-w-[200px]">
              <Select
                value={filter.category}
                onValueChange={(value) => setFilter({ ...filter, category: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="rewash">Re-Wash</SelectItem>
                  <SelectItem value="self-serve">Self-Serve</SelectItem>
                  <SelectItem value="repairs">Repairs</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <Select
                value={filter.status}
                onValueChange={(value) => setFilter({ ...filter, status: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <Input
                placeholder="Search reports..."
                value={filter.search}
                onChange={(e) => setFilter({ ...filter, search: e.target.value })}
              />
            </div>
            <Input
              type="date"
              className="w-auto"
              value={filter.startDate}
              onChange={(e) => setFilter({ ...filter, startDate: e.target.value })}
            />
            <Input
              type="date"
              className="w-auto"
              value={filter.endDate}
              onChange={(e) => setFilter({ ...filter, endDate: e.target.value })}
            />
            <div className="flex items-center space-x-2">
              <Checkbox
                id="include-archived"
                checked={filter.includeArchived}
                onCheckedChange={(checked) => setFilter({ ...filter, includeArchived: !!checked })}
                data-testid="checkbox-include-archived"
              />
              <label htmlFor="include-archived" className="text-sm">Include Archived</label>
            </div>
          </div>

          {/* Reports List */}
          <div className="space-y-4">
            {filteredReports.map((report) => (
              <div
                key={report.id}
                className="flex items-start justify-between border rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                <div 
                  className="space-y-2 flex-1 cursor-pointer" 
                  onClick={() => setSelectedReport(report)}
                  data-testid={`report-details-${report.id}`}
                >
                  <div className="flex items-center space-x-2">
                    <Badge variant={getStatusVariant(report.status)}>
                      {report.status}
                    </Badge>
                    <span className="font-medium capitalize">{report.type}</span>
                    {report.temperature && (
                      <span className="text-sm text-muted-foreground flex items-center">
                        <Thermometer className="h-4 w-4 mr-1" />
                        {report.temperature}°C
                      </span>
                    )}
                  </div>
                  <p className="text-sm">
                    {(report.content as any).description}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(report.dateTime).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center space-x-2 min-w-0">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedReport(report);
                    }}
                    data-testid={`button-view-${report.id}`}
                    title="View Details"
                    className="shrink-0"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  {report.status !== "archived" && (
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        archiveMutation.mutate(report.id);
                      }}
                      disabled={archiveMutation.isPending}
                      data-testid={`button-archive-${report.id}`}
                      title="Archive Report"
                      className="shrink-0"
                    >
                      <Archive className="h-4 w-4" />
                    </Button>
                  )}
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMutation.mutate(report.id);
                    }}
                    disabled={deleteMutation.isPending}
                    data-testid={`button-delete-${report.id}`}
                    title="Delete Report Permanently"
                    className="shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <Checkbox
                    checked={report.status === "completed"}
                    onCheckedChange={(checked) => handleStatusUpdate(report.id, !!checked)}
                    disabled={statusMutation.isPending || report.status === "archived"}
                    data-testid={`checkbox-status-${report.id}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Report Details Dialog */}
      <Dialog open={!!selectedReport} onOpenChange={() => setSelectedReport(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedReport?.type} Report - {selectedReport && new Date(selectedReport.dateTime).toLocaleDateString()}
            </DialogTitle>
          </DialogHeader>
          {selectedReport && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <strong>Status:</strong>
                  <Badge className="ml-2" variant={getStatusVariant(selectedReport.status)}>
                    {selectedReport.status}
                  </Badge>
                </div>
                <div>
                  <strong>Type:</strong> <span className="capitalize">{selectedReport.type}</span>
                </div>
                <div>
                  <strong>Date & Time:</strong> {new Date(selectedReport.dateTime).toLocaleString()}
                </div>
                {selectedReport.temperature && (
                  <div className="flex items-center">
                    <strong>Temperature:</strong>
                    <span className="ml-2 flex items-center">
                      <Thermometer className="h-4 w-4 mr-1" />
                      {selectedReport.temperature}°C
                    </span>
                  </div>
                )}
              </div>
              
              <div>
                <strong>Description:</strong>
                <p className="mt-2 p-3 bg-gray-50 dark:bg-gray-800 rounded">
                  {(selectedReport.content as any).description}
                </p>
              </div>
              
              {(selectedReport.content as any).priority && (
                <div>
                  <strong>Priority:</strong> <span className="capitalize">{(selectedReport.content as any).priority}</span>
                </div>
              )}
              
              {(selectedReport.content as any).stallNumbers && (selectedReport.content as any).stallNumbers.length > 0 && (
                <div>
                  <strong>Stall Numbers:</strong> {(selectedReport.content as any).stallNumbers.join(", ")}
                </div>
              )}
              
              {(selectedReport.content as any).estimatedCost && (
                <div>
                  <strong>Estimated Cost:</strong> ${(selectedReport.content as any).estimatedCost}
                </div>
              )}
              
              {selectedReport.images && selectedReport.images.length > 0 && (
                <div>
                  <strong>Images:</strong>
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    {selectedReport.images.map((image, index) => (
                      <img
                        key={index}
                        src={image}
                        alt={`Report image ${index + 1}`}
                        className="rounded border max-h-48 object-cover"
                      />
                    ))}
                  </div>
                </div>
              )}
              
              <div className="pt-4 border-t flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setSelectedReport(null)}>
                  Close
                </Button>
                {selectedReport.status !== "archived" && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      archiveMutation.mutate(selectedReport.id);
                      setSelectedReport(null);
                    }}
                    disabled={archiveMutation.isPending}
                    data-testid="button-archive-dialog"
                  >
                    Archive Report
                  </Button>
                )}
                <Button
                  variant="destructive"
                  onClick={() => {
                    deleteMutation.mutate(selectedReport.id);
                    setSelectedReport(null);
                  }}
                  disabled={deleteMutation.isPending}
                  data-testid="button-delete-dialog"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Permanently
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}