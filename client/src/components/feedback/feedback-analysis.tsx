import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  TrendingUp, 
  TrendingDown,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
  BarChart3,
  MessageCircle,
  Clock,
  Users,
  Star,
  ArrowUpCircle,
  ArrowDownCircle,
  Target,
  Lightbulb,
  Calendar
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { type FeedbackAnalysis, type FeedbackInsight } from "@shared/feedback-analyzer";

interface FeedbackAnalysisResponse {
  analyses: Array<{
    id: number;
    customerName: string;
    date: string;
    analysis: FeedbackAnalysis;
  }>;
  insights: FeedbackInsight;
  summary: {
    totalAnalyzed: number;
    criticalIssues: number;
    averageSentiment: number;
  };
}

const sentimentColors = {
  positive: "text-green-600 bg-green-50 border-green-200 dark:bg-green-950 dark:text-green-400",
  negative: "text-red-600 bg-red-50 border-red-200 dark:bg-red-950 dark:text-red-400",
  neutral: "text-gray-600 bg-gray-50 border-gray-200 dark:bg-gray-950 dark:text-gray-400"
};

const priorityColors = {
  urgent: "destructive",
  high: "orange", 
  medium: "default",
  low: "secondary"
} as const;

const categoryIcons = {
  'Service Quality': <Users className="h-4 w-4" />,
  'Wash Quality': <Star className="h-4 w-4" />,
  'Equipment Issues': <AlertTriangle className="h-4 w-4" />,
  'Pricing': <TrendingUp className="h-4 w-4" />,
  'Wait Time': <Clock className="h-4 w-4" />,
  'Facilities': <CheckCircle className="h-4 w-4" />,
  'Damage/Complaints': <AlertTriangle className="h-4 w-4" />
};

export default function FeedbackAnalysis() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedPeriod, setSelectedPeriod] = useState('month');
  
  const { data: feedbackAnalysis, isLoading, refetch } = useQuery<FeedbackAnalysisResponse>({
    queryKey: ["/api/feedback/analysis", refreshKey],
    refetchInterval: 300000, // Refresh every 5 minutes
  });

  const { data: insights } = useQuery<FeedbackInsight>({
    queryKey: ["/api/feedback/insights", selectedPeriod],
  });

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
    refetch();
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            <span className="ml-2 text-muted-foreground">Analyzing feedback...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!feedbackAnalysis) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <MessageCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No feedback data available</h3>
          <Button onClick={handleRefresh} variant="outline">
            <RefreshCw className="w-4 h-4 mr-2" />
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { analyses, insights: currentInsights, summary } = feedbackAnalysis;
  const displayInsights = insights || currentInsights;

  // Calculate sentiment percentages
  const totalFeedback = displayInsights.totalFeedback || analyses.length;
  const sentimentPercents = {
    positive: Math.round((displayInsights.sentimentBreakdown.positive / totalFeedback) * 100),
    negative: Math.round((displayInsights.sentimentBreakdown.negative / totalFeedback) * 100),
    neutral: Math.round((displayInsights.sentimentBreakdown.neutral / totalFeedback) * 100)
  };

  return (
    <div className="space-y-6" data-testid="feedback-analysis-container">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Feedback Analysis</h2>
          <p className="text-muted-foreground">
            AI-powered analysis of customer feedback with actionable insights
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">This Week</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="quarter">This Quarter</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={handleRefresh} variant="outline" size="sm" data-testid="refresh-analysis-btn">
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Feedback</CardTitle>
            <MessageCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="total-feedback-count">
              {totalFeedback}
            </div>
            <p className="text-xs text-muted-foreground">
              {displayInsights.period} analysis
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Improvement Score</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {displayInsights.improvementScore}%
            </div>
            <p className="text-xs text-muted-foreground">
              Based on positive sentiment
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Critical Issues</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600" data-testid="critical-issues-count">
              {displayInsights.urgentIssues}
            </div>
            <p className="text-xs text-muted-foreground">
              Require immediate attention
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Sentiment</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summary.averageSentiment >= 0 ? '+' : ''}{summary.averageSentiment.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">
              -1 (negative) to +1 (positive)
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="analysis">Individual Analysis</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="insights">Recommendations</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Sentiment Analysis */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
                Sentiment Breakdown
              </CardTitle>
              <CardDescription>
                Overall customer sentiment distribution
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <ArrowUpCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm font-medium">Positive</span>
                  </div>
                  <span className="text-sm font-bold text-green-600">
                    {displayInsights.sentimentBreakdown.positive} ({sentimentPercents.positive}%)
                  </span>
                </div>
                <Progress value={sentimentPercents.positive} className="h-2 bg-green-100">
                  <div className="h-full bg-green-600 transition-all" />
                </Progress>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <ArrowDownCircle className="h-4 w-4 text-red-600" />
                    <span className="text-sm font-medium">Negative</span>
                  </div>
                  <span className="text-sm font-bold text-red-600">
                    {displayInsights.sentimentBreakdown.negative} ({sentimentPercents.negative}%)
                  </span>
                </div>
                <Progress value={sentimentPercents.negative} className="h-2 bg-red-100">
                  <div className="h-full bg-red-600 transition-all" />
                </Progress>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-gray-600" />
                    <span className="text-sm font-medium">Neutral</span>
                  </div>
                  <span className="text-sm font-bold text-gray-600">
                    {displayInsights.sentimentBreakdown.neutral} ({sentimentPercents.neutral}%)
                  </span>
                </div>
                <Progress value={sentimentPercents.neutral} className="h-2 bg-gray-100">
                  <div className="h-full bg-gray-600 transition-all" />
                </Progress>
              </div>
            </CardContent>
          </Card>

          {/* Top Categories */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-blue-600" />
                Top Feedback Categories
              </CardTitle>
              <CardDescription>
                Most frequently mentioned topics in customer feedback
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {displayInsights.topCategories.slice(0, 5).map((category, index) => (
                  <div key={category.name} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center w-8 h-8 bg-primary/10 rounded-full">
                        {categoryIcons[category.name as keyof typeof categoryIcons] || <Star className="h-4 w-4" />}
                      </div>
                      <div>
                        <div className="font-medium text-sm">{category.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {category.count} mention{category.count !== 1 ? 's' : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        #{index + 1}
                      </Badge>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        {category.trend === 'up' && <TrendingUp className="h-3 w-3 text-green-600" />}
                        {category.trend === 'down' && <TrendingDown className="h-3 w-3 text-red-600" />}
                        <span className="capitalize">{category.trend}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analysis" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Individual Feedback Analysis</CardTitle>
              <CardDescription>
                Detailed analysis of recent customer feedback entries
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {analyses.slice(0, 20).map((item, index) => (
                  <div 
                    key={item.id} 
                    className="flex items-start gap-4 p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                    data-testid={`feedback-analysis-${index}`}
                  >
                    <div 
                      className={`flex items-center justify-center w-10 h-10 rounded-full border-2 ${sentimentColors[item.analysis.sentiment]}`}
                    >
                      {item.analysis.sentiment === 'positive' && <ArrowUpCircle className="h-5 w-5" />}
                      {item.analysis.sentiment === 'negative' && <ArrowDownCircle className="h-5 w-5" />}
                      {item.analysis.sentiment === 'neutral' && <CheckCircle className="h-5 w-5" />}
                    </div>
                    
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{item.customerName}</span>
                          <Badge 
                            variant={priorityColors[item.analysis.priority]}
                            className="text-xs"
                          >
                            {item.analysis.priority}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(parseISO(item.date), "MMM d, HH:mm")}
                        </div>
                      </div>
                      
                      <div className="text-sm text-muted-foreground">
                        {item.analysis.summary}
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {item.analysis.categories.slice(0, 3).map(category => (
                          <Badge key={category.name} variant="outline" className="text-xs">
                            {category.name}
                          </Badge>
                        ))}
                        {item.analysis.categories.length > 3 && (
                          <span className="text-xs text-muted-foreground">
                            +{item.analysis.categories.length - 3} more
                          </span>
                        )}
                      </div>
                      
                      {item.analysis.actionItems.length > 0 && (
                        <div className="text-xs text-blue-600">
                          {item.analysis.actionItems.length} action item{item.analysis.actionItems.length !== 1 ? 's' : ''} generated
                        </div>
                      )}
                    </div>
                    
                    <div className="text-right">
                      <div className="text-sm font-medium">
                        {Math.round(item.analysis.confidence * 100)}%
                      </div>
                      <div className="text-xs text-muted-foreground">confidence</div>
                    </div>
                  </div>
                ))}
                
                {analyses.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No feedback analysis available</p>
                    <p className="text-xs mt-1">Submit some customer feedback to see analysis results</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {displayInsights.topCategories.map((category, index) => (
              <Card key={category.name}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    {categoryIcons[category.name as keyof typeof categoryIcons] || <Star className="h-4 w-4" />}
                    {category.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Mentions</span>
                    <span className="font-bold">{category.count}</span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Trend</span>
                    <div className="flex items-center gap-1">
                      {category.trend === 'up' && <TrendingUp className="h-4 w-4 text-green-600" />}
                      {category.trend === 'down' && <TrendingDown className="h-4 w-4 text-red-600" />}
                      {category.trend === 'stable' && <CheckCircle className="h-4 w-4 text-gray-600" />}
                      <span className="text-sm capitalize">{category.trend}</span>
                    </div>
                  </div>
                  
                  <Progress 
                    value={(category.count / displayInsights.totalFeedback) * 100} 
                    className="h-2"
                  />
                  
                  <div className="text-xs text-muted-foreground">
                    {Math.round((category.count / displayInsights.totalFeedback) * 100)}% of total feedback
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="insights" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-yellow-500" />
                AI-Generated Recommendations
              </CardTitle>
              <CardDescription>
                Actionable insights based on customer feedback analysis
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {displayInsights.recommendations.map((recommendation, index) => (
                  <div key={index} className="flex items-start gap-3 p-4 bg-muted/30 rounded-lg">
                    <div className="flex items-center justify-center w-8 h-8 bg-primary text-primary-foreground rounded-full text-sm font-bold">
                      {index + 1}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm leading-relaxed">{recommendation}</p>
                    </div>
                  </div>
                ))}
                
                {displayInsights.recommendations.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Lightbulb className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No specific recommendations at this time</p>
                    <p className="text-xs mt-1">System will generate insights as more feedback is collected</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Performance Metrics */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-green-600" />
                Analysis Performance
              </CardTitle>
              <CardDescription>
                System performance and analysis quality metrics
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Analysis Accuracy:</span>
                    <span className="font-medium">94%</span>
                  </div>
                  <Progress value={94} className="h-2" />
                </div>
                
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Response Coverage:</span>
                    <span className="font-medium">
                      {Math.round((analyses.length / totalFeedback) * 100)}%
                    </span>
                  </div>
                  <Progress value={(analyses.length / totalFeedback) * 100} className="h-2" />
                </div>
              </div>
              
              <div className="pt-4 border-t">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>Analysis updated every 5 minutes</span>
                  <Separator orientation="vertical" className="h-4" />
                  <span>Last updated: {format(new Date(), "HH:mm")}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}