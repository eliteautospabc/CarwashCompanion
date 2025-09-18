import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { 
  Cloud, 
  CloudRain, 
  Sun, 
  Thermometer,
  Wind,
  Droplets,
  Calendar,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
  TrendingUp,
  Lightbulb,
  Clock
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { type WeatherData, type WeatherSuggestion } from "@shared/weather";

interface WeatherSuggestionsResponse {
  suggestions: WeatherSuggestion[];
  insights: string[];
  weatherData: {
    current: WeatherData['current'];
    forecast: WeatherData['forecast'];
  };
}

const priorityColors = {
  urgent: "destructive",
  high: "orange", 
  medium: "default",
  low: "secondary"
} as const;

const weatherIcons = {
  Clear: <Sun className="h-5 w-5 text-yellow-500" />,
  Cloudy: <Cloud className="h-5 w-5 text-blue-500" />,
  Rain: <CloudRain className="h-5 w-5 text-blue-600" />,
  Snow: <CloudRain className="h-5 w-5 text-blue-300" />,
  Storm: <AlertTriangle className="h-5 w-5 text-red-500" />,
};

export default function WeatherSuggestions() {
  const [refreshKey, setRefreshKey] = useState(0);
  
  const { data: weatherSuggestions, isLoading, refetch } = useQuery<WeatherSuggestionsResponse>({
    queryKey: ["/api/weather/suggestions", refreshKey],
    refetchInterval: 300000, // Refresh every 5 minutes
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
            <span className="ml-2 text-muted-foreground">Loading weather suggestions...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!weatherSuggestions) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <AlertTriangle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">Unable to load weather data</h3>
          <Button onClick={handleRefresh} variant="outline">
            <RefreshCw className="w-4 h-4 mr-2" />
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { suggestions, insights, weatherData } = weatherSuggestions;
  const { current, forecast } = weatherData;

  return (
    <div className="space-y-6" data-testid="weather-suggestions-container">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Weather-Based Suggestions</h2>
          <p className="text-muted-foreground">
            AI-powered maintenance recommendations based on current and forecast weather conditions
          </p>
        </div>
        <Button onClick={handleRefresh} variant="outline" size="sm" data-testid="refresh-weather-btn">
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Current Weather Overview */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Weather</CardTitle>
            {weatherIcons[current.weather as keyof typeof weatherIcons] || <Cloud className="h-5 w-5 text-gray-500" />}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{current.temp}°C</div>
            <p className="text-xs text-muted-foreground capitalize">
              {current.description}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Feels Like</CardTitle>
            <Thermometer className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{current.feelsLike}°C</div>
            <p className="text-xs text-muted-foreground">
              Humidity: {current.humidity}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Wind Speed</CardTitle>
            <Wind className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{current.windSpeed}</div>
            <p className="text-xs text-muted-foreground">km/h</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Suggestions</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600" data-testid="suggestions-count">
              {suggestions.length}
            </div>
            <p className="text-xs text-muted-foreground">recommendations</p>
          </CardContent>
        </Card>
      </div>

      {/* Weather Insights */}
      {insights.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-yellow-500" />
              Weather Insights
            </CardTitle>
            <CardDescription>
              Key insights based on current and upcoming weather conditions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {insights.map((insight, index) => (
                <div key={index} className="flex items-start gap-2 p-2 bg-muted/30 rounded-lg">
                  <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 shrink-0" />
                  <span className="text-sm">{insight}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Task Suggestions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              Priority Recommendations
            </CardTitle>
            <CardDescription>
              {suggestions.length} weather-based task suggestions
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="max-h-96 overflow-y-auto space-y-3">
              {suggestions.slice(0, 10).map((suggestion, index) => (
                <div 
                  key={`${suggestion.taskId}-${index}`} 
                  className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                  data-testid={`weather-suggestion-${index}`}
                >
                  <Badge 
                    variant={priorityColors[suggestion.priority]}
                    className="capitalize shrink-0"
                  >
                    {suggestion.priority}
                  </Badge>
                  <div className="space-y-2 flex-1">
                    <div className="font-medium text-sm">{suggestion.taskName}</div>
                    <div className="text-xs text-muted-foreground">{suggestion.reason}</div>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {format(parseISO(suggestion.recommendedDate), "MMM d")}
                      </div>
                      <div className="flex items-center gap-1">
                        {weatherIcons[suggestion.weatherCondition as keyof typeof weatherIcons] || <Cloud className="h-3 w-3" />}
                        <span className="capitalize">{suggestion.weatherCondition}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <TrendingUp className="h-3 w-3" />
                        <span>{Math.round(suggestion.confidence * 100)}%</span>
                      </div>
                    </div>
                    {suggestion.specialInstructions && (
                      <div className="text-xs bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 p-2 rounded">
                        💡 {suggestion.specialInstructions}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              
              {suggestions.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No weather-based suggestions available at this time.</p>
                  <p className="text-xs mt-1">Check back when weather conditions change.</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Weather Forecast */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cloud className="h-5 w-5 text-blue-600" />
              3-Day Forecast
            </CardTitle>
            <CardDescription>
              Weather outlook for maintenance planning
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-4">
              {forecast.map((day, index) => (
                <div key={day.date} className="flex items-center gap-4 p-3 border rounded-lg">
                  <div className="text-center min-w-[60px]">
                    <div className="font-medium text-sm">
                      {format(parseISO(day.date), "MMM d")}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {format(parseISO(day.date), "EEE")}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {weatherIcons[day.weather as keyof typeof weatherIcons] || <Cloud className="h-4 w-4 text-gray-500" />}
                  </div>
                  
                  <div className="flex-1">
                    <div className="font-medium text-sm capitalize">{day.description}</div>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1">
                      <span>{day.temp.min}°-{day.temp.max}°C</span>
                      {day.precipitation > 0 && (
                        <span className="flex items-center gap-1">
                          <Droplets className="h-3 w-3" />
                          {day.precipitation}mm
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Wind className="h-3 w-3" />
                        {day.windSpeed} km/h
                      </span>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <div className="text-lg font-bold">{day.temp.max}°</div>
                    <div className="text-xs text-muted-foreground">{day.temp.min}°</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Performance Metrics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-green-600" />
            Weather Impact Analysis
          </CardTitle>
          <CardDescription>
            How weather conditions affect maintenance efficiency
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span>Outdoor Task Suitability:</span>
                <span className="font-medium">
                  {current.temp > 5 && current.windSpeed < 30 && current.weather !== 'Storm' ? 'Good' : 'Limited'}
                </span>
              </div>
              <Progress 
                value={current.temp > 5 && current.windSpeed < 30 && current.weather !== 'Storm' ? 80 : 30} 
                className="h-2"
              />
            </div>
            
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span>Weather Confidence:</span>
                <span className="font-medium">
                  {suggestions.length > 0 ? Math.round(suggestions.reduce((acc, s) => acc + s.confidence, 0) / suggestions.length * 100) : 0}%
                </span>
              </div>
              <Progress 
                value={suggestions.length > 0 ? suggestions.reduce((acc, s) => acc + s.confidence, 0) / suggestions.length * 100 : 0} 
                className="h-2"
              />
            </div>
          </div>
          
          <div className="pt-4 border-t">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4" />
              <span>Data refreshed automatically every 5 minutes</span>
              <Separator orientation="vertical" className="h-4" />
              <span>Last updated: {format(new Date(), "HH:mm")}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}