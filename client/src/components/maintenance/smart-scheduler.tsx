import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { 
  Clock, 
  AlertTriangle, 
  CheckCircle, 
  Cloud, 
  CloudRain, 
  Sun, 
  Thermometer,
  ArrowRight,
  Calendar,
  Zap,
  Target
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { type MaintenanceTask } from "@shared/schema";
import { type SchedulingRecommendation, type ScheduleOptimization } from "../../../lib/smart-scheduler";

interface GenerateScheduleResponse {
  recommendations: SchedulingRecommendation[];
  optimization: ScheduleOptimization;
}

const priorityColors = {
  urgent: "destructive",
  high: "orange", 
  medium: "default",
  low: "secondary"
} as const;

const weatherIcons = {
  optimal: <Sun className="h-4 w-4 text-yellow-500" />,
  good: <Cloud className="h-4 w-4 text-blue-500" />,
  poor: <CloudRain className="h-4 w-4 text-gray-500" />,
  unsuitable: <AlertTriangle className="h-4 w-4 text-red-500" />
};

export default function SmartScheduler() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentWeather, setCurrentWeather] = useState<string>("Clear");
  const [currentTemp, setCurrentTemp] = useState<number>(15);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tasks } = useQuery<MaintenanceTask[]>({
    queryKey: ["/api/tasks"],
  });

  const { data: latestSchedule, refetch: refetchSchedule } = useQuery<GenerateScheduleResponse>({
    queryKey: ["/api/schedule/latest"],
    enabled: false,
  });

  const generateScheduleMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/schedule/generate", {
        weatherCondition: currentWeather,
        temperature: currentTemp
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to generate schedule");
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["/api/schedule/latest"], data);
      toast({
        title: "Smart Schedule Generated!",
        description: `Found ${data.recommendations.length} recommendations and optimized task sequence.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleGenerateSchedule = () => {
    setIsGenerating(true);
    generateScheduleMutation.mutate();
    setTimeout(() => setIsGenerating(false), 2000);
  };

  const incompleteTasks = tasks?.filter(task => !task.completedAt) || [];
  const overdueTasks = tasks?.filter(task => task.isOverdue) || [];

  return (
    <div className="space-y-6" data-testid="smart-scheduler-container">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Smart Scheduling System</h2>
          <p className="text-muted-foreground">
            AI-powered task optimization and intelligent scheduling recommendations
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Thermometer className="h-4 w-4" />
          <span className="text-sm font-medium">{currentTemp}°C</span>
          <Badge variant="outline" className="ml-2">
            {currentWeather}
          </Badge>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Tasks</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="pending-tasks-count">
              {incompleteTasks.length}
            </div>
            <p className="text-xs text-muted-foreground">
              tasks require attention
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue Tasks</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive" data-testid="overdue-tasks-count">
              {overdueTasks.length}
            </div>
            <p className="text-xs text-muted-foreground">
              urgent priority
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Weather Status</CardTitle>
            {weatherIcons[latestSchedule?.optimization.weatherSuitability || 'good']}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold capitalize">
              {latestSchedule?.optimization.weatherSuitability || 'Good'}
            </div>
            <p className="text-xs text-muted-foreground">
              for outdoor tasks
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Efficiency</CardTitle>
            <Target className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {latestSchedule?.optimization.estimatedDuration ? 
                Math.round((8 * 60 / latestSchedule.optimization.estimatedDuration) * 100) : 85}%
            </div>
            <p className="text-xs text-muted-foreground">
              estimated productivity
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Generation Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-blue-600" />
            Generate Smart Schedule
          </CardTitle>
          <CardDescription>
            Get AI-powered recommendations based on current conditions and task priorities
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <label htmlFor="weather" className="text-sm font-medium">Weather:</label>
              <select 
                id="weather"
                value={currentWeather} 
                onChange={(e) => setCurrentWeather(e.target.value)}
                className="px-3 py-1 border rounded-md text-sm"
                data-testid="weather-selector"
              >
                <option value="Clear">Clear</option>
                <option value="Cloudy">Cloudy</option>
                <option value="Rainy">Rainy</option>
                <option value="Snowy">Snowy</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="temperature" className="text-sm font-medium">Temperature:</label>
              <input
                id="temperature"
                type="number"
                value={currentTemp}
                onChange={(e) => setCurrentTemp(parseInt(e.target.value))}
                className="w-20 px-3 py-1 border rounded-md text-sm"
                min="-20"
                max="40"
                data-testid="temperature-input"
              />
              <span className="text-sm text-muted-foreground">°C</span>
            </div>
          </div>
          
          <Button
            onClick={handleGenerateSchedule}
            disabled={isGenerating || generateScheduleMutation.isPending}
            className="w-full"
            data-testid="generate-schedule-btn"
          >
            {isGenerating || generateScheduleMutation.isPending ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                Generating Smart Schedule...
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 mr-2" />
                Generate Smart Schedule
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Schedule Results */}
      {latestSchedule && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Recommendations */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-green-600" />
                Priority Recommendations
              </CardTitle>
              <CardDescription>
                {latestSchedule.recommendations.length} intelligent task suggestions
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="max-h-80 overflow-y-auto space-y-3">
                {latestSchedule.recommendations.slice(0, 8).map((rec, index) => (
                  <div 
                    key={index} 
                    className="flex items-start gap-3 p-3 border rounded-lg"
                    data-testid={`recommendation-${index}`}
                  >
                    <Badge 
                      variant={priorityColors[rec.priority]}
                      className="capitalize shrink-0"
                    >
                      {rec.priority}
                    </Badge>
                    <div className="space-y-1 flex-1">
                      <div className="font-medium text-sm">{rec.taskName}</div>
                      <div className="text-xs text-muted-foreground">{rec.reason}</div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {format(rec.recommendedTime, "MMM d, h:mm a")}
                        {rec.weatherDependency && (
                          <>
                            <Separator orientation="vertical" className="h-3" />
                            <span className="capitalize">{rec.weatherDependency.replace('_', ' ')}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Optimization */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowRight className="h-5 w-5 text-blue-600" />
                Schedule Optimization
              </CardTitle>
              <CardDescription>
                Optimized task sequence for maximum efficiency
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3">
                <div className="flex justify-between text-sm">
                  <span>Estimated Duration:</span>
                  <span className="font-medium">
                    {Math.round(latestSchedule.optimization.estimatedDuration)} minutes
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Weather Suitability:</span>
                  <div className="flex items-center gap-1">
                    {weatherIcons[latestSchedule.optimization.weatherSuitability]}
                    <span className="capitalize font-medium">
                      {latestSchedule.optimization.weatherSuitability}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Tasks in Sequence:</span>
                  <span className="font-medium">
                    {latestSchedule.optimization.suggestedSequence.length}
                  </span>
                </div>
              </div>
              
              <Separator />
              
              <div className="space-y-2">
                <h4 className="font-medium text-sm">Optimization Insights:</h4>
                <div className="space-y-1">
                  {latestSchedule.optimization.recommendations.map((insight, index) => (
                    <div key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                      <CheckCircle className="h-3 w-3 text-green-600 mt-0.5 shrink-0" />
                      <span>{insight}</span>
                    </div>
                  ))}
                </div>
              </div>
              
              {latestSchedule.optimization.estimatedDuration > 0 && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Progress:</span>
                    <span>{Math.round((latestSchedule.optimization.estimatedDuration / (8 * 60)) * 100)}%</span>
                  </div>
                  <Progress 
                    value={Math.round((latestSchedule.optimization.estimatedDuration / (8 * 60)) * 100)} 
                    className="h-2"
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Empty State */}
      {!latestSchedule && !generateScheduleMutation.isPending && (
        <Card>
          <CardContent className="py-12 text-center">
            <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No Schedule Generated</h3>
            <p className="text-muted-foreground mb-4">
              Generate a smart schedule to get AI-powered task recommendations and optimization insights.
            </p>
            <Button onClick={handleGenerateSchedule} variant="outline">
              <Zap className="w-4 h-4 mr-2" />
              Get Started
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}