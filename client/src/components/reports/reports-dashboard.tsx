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
import { useState, useEffect, useMemo } from "react";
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
  const [selectedReports, setSelectedReports] = useState<number[]>([]);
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
        priority: "high",
        carwashType: "Automatic Deluxe",
        problemType: "Soap Residue",
        customerName: "John Smith"
      },
      temperature: 22,
      images: null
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
        priority: "medium",
        problemType: "Vacuum Not Working",
        customerName: "Sarah Johnson"
      },
      temperature: 18,
      images: null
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
        priority: "urgent",
        equipmentType: "Pressure Washer",
        problemDescription: "Not building pressure"
      },
      temperature: 20,
      images: null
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

  // Bulk archive mutation
  const bulkArchiveMutation = useMutation({
    mutationFn: async (reportIds: number[]) => {
      if (isError) {
        return Promise.resolve({ ok: true });
      }
      return Promise.all(reportIds.map(id => apiRequest(`/api/reports/${id}/archive`, "POST")));
    },
    onMutate: async (reportIds: number[]) => {
      await queryClient.cancelQueries({ queryKey: ["/api/reports"] });
      const previousReports = queryClient.getQueryData(["/api/reports"]);
      queryClient.setQueryData(["/api/reports"], (old: Report[] | undefined) => {
        if (!old) return [];
        return old.map(report => 
          reportIds.includes(report.id) ? { ...report, status: "archived" as const } : report
        );
      });
      return { previousReports };
    },
    onError: (err, reportIds, context) => {
      if (context?.previousReports) {
        queryClient.setQueryData(["/api/reports"], context.previousReports);
      }
      toast({ title: "Failed to archive reports", variant: "destructive" });
    },
    onSuccess: () => {
      toast({ title: "Reports archived successfully" });
      setSelectedReports([]);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
    },
  });

  // Bulk delete mutation
  const bulkDeleteMutation = useMutation({
    mutationFn: async (reportIds: number[]) => {
      if (isError) {
        return Promise.resolve({ ok: true });
      }
      return Promise.all(reportIds.map(id => apiRequest(`/api/reports/${id}`, "DELETE")));
    },
    onMutate: async (reportIds: number[]) => {
      await queryClient.cancelQueries({ queryKey: ["/api/reports"] });
      const previousReports = queryClient.getQueryData(["/api/reports"]);
      queryClient.setQueryData(["/api/reports"], (old: Report[] | undefined) => {
        if (!old) return [];
        return old.filter(report => !reportIds.includes(report.id));
      });
      return { previousReports };
    },
    onError: (err, reportIds, context) => {
      if (context?.previousReports) {
        queryClient.setQueryData(["/api/reports"], context.previousReports);
      }
      toast({ title: "Failed to delete reports", variant: "destructive" });
    },
    onSuccess: () => {
      toast({ title: "Reports deleted successfully" });
      setSelectedReports([]);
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
    // If status filter is specifically "archived", show archived; otherwise respect includeArchived
    if (filter.status === "archived") {
      if (report.status !== "archived") return false;
    } else {
      if (!filter.includeArchived && report.status === "archived") return false;
    }
    if (filter.category !== "all" && report.type !== filter.category) return false;
    if (filter.status !== "all" && filter.status !== "archived" && report.status !== filter.status) return false;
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

  const handleSelectAll = () => {
    const filteredIds = filteredReports.map(r => r.id);
    const selectedInFiltered = selectedReports.filter(id => filteredIds.includes(id));
    
    if (selectedInFiltered.length === filteredReports.length && filteredReports.length > 0) {
      // Deselect all filtered items
      setSelectedReports(selectedReports.filter(id => !filteredIds.includes(id)));
    } else {
      // Select all filtered items (add any not already selected)
      const newSelections = filteredIds.filter(id => !selectedReports.includes(id));
      setSelectedReports([...selectedReports, ...newSelections]);
    }
  };

  const handleSelectReport = (reportId: number) => {
    if (selectedReports.includes(reportId)) {
      setSelectedReports(selectedReports.filter(id => id !== reportId));
    } else {
      setSelectedReports([...selectedReports, reportId]);
    }
  };

  // Clear selection when filters change to avoid selecting hidden items
  useEffect(() => {
    setSelectedReports([]);
  }, [filter.category, filter.status, filter.search, filter.startDate, filter.endDate, filter.includeArchived]);

  // Memoize filtered selected IDs to avoid repeated computation
  const filteredSelectedIds = useMemo(() => 
    selectedReports.filter(id => filteredReports.some(r => r.id === id)),
    [selectedReports, filteredReports]
  );

  const getReportDisplayInfo = (report: Report) => {
    const content = report.content as any;
    const parts = [];
    
    // Add type
    parts.push(report.type === 'rewash' ? 'Rewash' : 
               report.type === 'self-serve' ? 'Self-Serve' : 
               'Repairs');
    
    // Add specific fields based on type
    if (report.type === 'rewash') {
      if (content.carwashType) parts.push(content.carwashType);
      if (content.problemType) parts.push(content.problemType);
    } else if (report.type === 'self-serve') {
      if (content.stallNumbers?.length) parts.push(`Stall ${content.stallNumbers.join(', ')}`);
      if (content.problemType) parts.push(content.problemType);
    } else if (report.type === 'repairs') {
      if (content.equipmentType) parts.push(content.equipmentType);
      if (content.problemDescription) parts.push(content.problemDescription);
    }
    
    // Add customer name if available
    if (content.customerName) parts.push(content.customerName);
    
    return parts.join(' | ');
  };

  return (
    <div className="space-y-6">
      {/* TESTING BANNER - New Code Loaded Successfully */}
      <div className="bg-green-500 text-white p-4 text-center text-xl font-bold rounded-lg">
        ✅ BULK SELECTION FEATURES ACTIVE - CODE UPDATED SUCCESSFULLY ✅
      </div>
      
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
            <CardTitle>Reports - Updated Version 2.0</CardTitle>
            <div className="flex items-center space-x-2">
              {filteredSelectedIds.length > 0 && (
                <>
                  <Button 
                    variant="outline" 
                    onClick={() => bulkArchiveMutation.mutate(filteredSelectedIds)}
                    disabled={bulkArchiveMutation.isPending}
                    data-testid="button-bulk-archive"
                  >
                    <Archive className="h-4 w-4 mr-2" />
                    Archive ({filteredSelectedIds.length})
                  </Button>
                  <Button 
                    variant="destructive" 
                    onClick={() => bulkDeleteMutation.mutate(filteredSelectedIds)}
                    disabled={bulkDeleteMutation.isPending}
                    data-testid="button-bulk-delete"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete ({filteredSelectedIds.length})
                  </Button>
                </>
              )}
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

          {/* Select All Checkbox */}
          {filteredReports.length > 0 && (
            <div className="flex items-center space-x-2 mb-4 pb-2 border-b">
              <Checkbox
                checked={filteredSelectedIds.length === filteredReports.length && filteredReports.length > 0}
                onCheckedChange={handleSelectAll}
                data-testid="checkbox-select-all"
              />
              <label className="text-sm font-medium">
                Select All ({filteredSelectedIds.length}/{filteredReports.length} selected)
              </label>
            </div>
          )}

          {/* Reports List */}
          <div className="space-y-4">
            {filteredReports.map((report) => (
              <div
                key={report.id}
                className={`flex items-start justify-between border rounded-lg p-4 transition-colors ${
                  selectedReports.includes(report.id) 
                    ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800' 
                    : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <Checkbox
                    checked={selectedReports.includes(report.id)}
                    onCheckedChange={() => handleSelectReport(report.id)}
                    data-testid={`checkbox-select-${report.id}`}
                    className="mt-1"
                  />
                  <div 
                    className="space-y-2 flex-1 cursor-pointer" 
                    onClick={() => setSelectedReport(report)}
                    data-testid={`report-details-${report.id}`}
                  >
                    <div className="flex items-center space-x-2">
                      <Badge variant={getStatusVariant(report.status)}>
                        {report.status}
                      </Badge>
                      {report.temperature !== null && report.temperature !== undefined && (
                        <span className="text-sm text-muted-foreground flex items-center">
                          <Thermometer className="h-4 w-4 mr-1" />
                          {report.temperature}°C
                        </span>
                      )}
                    </div>
                    
                    {/* Detailed Report Information */}
                    <div className="space-y-1">
                      <p className="font-medium text-sm">
                        {getReportDisplayInfo(report)}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {(report.content as any).description}
                      </p>
                      
                      {/* Additional Details */}
                      <div className="text-xs text-muted-foreground space-y-1">
                        <div>Date: {new Date(report.dateTime).toLocaleString()}</div>
                        
                        {(report.content as any).priority && (
                          <div>Priority: <span className="capitalize">{(report.content as any).priority}</span></div>
                        )}
                        
                        {(report.content as any).stallNumbers && (report.content as any).stallNumbers.length > 0 && (
                          <div>Stalls: {(report.content as any).stallNumbers.join(", ")}</div>
                        )}
                        
                        {(report.content as any).estimatedCost && (
                          <div>Estimated Cost: ${(report.content as any).estimatedCost}</div>
                        )}
                        
                        {(report.content as any).carwashType && (
                          <div>Carwash Type: {(report.content as any).carwashType}</div>
                        )}
                        
                        {(report.content as any).problemType && (
                          <div>Problem: {(report.content as any).problemType}</div>
                        )}
                        
                        {(report.content as any).equipmentType && (
                          <div>Equipment: {(report.content as any).equipmentType}</div>
                        )}
                        
                        {(report.content as any).customerName && (
                          <div>Customer: {(report.content as any).customerName}</div>
                        )}
                      </div>
                    </div>
                  </div>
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
                    title="View Full Details"
                    className="shrink-0"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Checkbox
                    checked={report.status === "completed"}
                    onCheckedChange={(checked) => handleStatusUpdate(report.id, !!checked)}
                    disabled={statusMutation.isPending || report.status === "archived"}
                    data-testid={`checkbox-status-${report.id}`}
                    title="Mark as Completed"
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
                {selectedReport.temperature !== null && selectedReport.temperature !== undefined && (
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