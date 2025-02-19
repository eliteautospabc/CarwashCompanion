import { useQuery } from "@tanstack/react-query";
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
import { useState } from "react";
import { type Report } from "@shared/schema";
import {
  Calendar,
  Filter,
  Download,
  CheckCircle2,
  AlertCircle,
  Thermometer,
} from "lucide-react";

export default function ReportsDashboard() {
  const [filter, setFilter] = useState({
    category: "all",
    status: "all",
    search: "",
    startDate: "",
    endDate: "",
  });

  const { data: reports = [] } = useQuery<Report[]>({
    queryKey: ["/api/reports"],
  });

  // Filter reports based on criteria
  const filteredReports = reports.filter((report) => {
    if (filter.category !== "all" && report.type !== filter.category) return false;
    if (filter.status !== "all" && report.status !== filter.status) return false;
    if (filter.search && !report.content.description?.toLowerCase().includes(filter.search.toLowerCase())) return false;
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
    // TODO: Implement export functionality
    console.log(`Exporting as ${format}`);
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
                  <SelectItem value="problems">Problems</SelectItem>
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
          </div>

          {/* Reports List */}
          <div className="space-y-4">
            {filteredReports.map((report) => (
              <div
                key={report.id}
                className="flex items-start justify-between border rounded-lg p-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Badge variant={report.status === "pending" ? "secondary" : "default"}>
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
                    {report.content.description}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(report.dateTime).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    checked={report.status === "completed"}
                    onCheckedChange={(checked) => {
                      // TODO: Implement status update mutation
                      console.log(`Updating status to ${checked ? 'completed' : 'pending'}`);
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
