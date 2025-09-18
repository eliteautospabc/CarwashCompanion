import { type MaintenanceTask } from "./schema";
import { addDays, format, isAfter } from 'date-fns';

export interface WeatherData {
  current: {
    temp: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number;
    weather: string;
    description: string;
    icon: string;
  };
  forecast: WeatherForecast[];
}

export interface WeatherForecast {
  date: string;
  temp: {
    min: number;
    max: number;
  };
  weather: string;
  description: string;
  icon: string;
  precipitation: number;
  windSpeed: number;
  humidity: number;
}

export interface WeatherSuggestion {
  taskId: number;
  taskName: string;
  priority: 'urgent' | 'high' | 'medium' | 'low';
  reason: string;
  recommendedDate: string; // ISO string for JSON serialization
  weatherCondition: string;
  confidence: number; // 0-1 scale
  alternativeDate?: string; // ISO string
  specialInstructions?: string;
}

/**
 * Weather-Based Task Suggestion System
 * Analyzes weather patterns and suggests optimal maintenance tasks
 */
export class WeatherSuggestionEngine {
  private static readonly DELTA_COORDINATES = { lat: 49.0851, lon: -122.8968 };
  
  /**
   * Generate weather-based task suggestions
   */
  static generateWeatherSuggestions(
    tasks: MaintenanceTask[],
    weatherData: WeatherData
  ): WeatherSuggestion[] {
    const suggestions: WeatherSuggestion[] = [];
    const today = new Date();
    
    // Analyze each task for weather compatibility
    for (const task of tasks) {
      if (task.completedAt) continue; // Skip completed tasks
      
      const taskSuggestions = this.analyzeTaskWeatherCompatibility(
        task,
        weatherData,
        today
      );
      suggestions.push(...taskSuggestions);
    }
    
    // Sort by priority and confidence
    return suggestions.sort((a, b) => {
      const priorityWeight = { urgent: 4, high: 3, medium: 2, low: 1 };
      const scoreA = priorityWeight[a.priority] * a.confidence;
      const scoreB = priorityWeight[b.priority] * b.confidence;
      return scoreB - scoreA;
    });
  }
  
  /**
   * Analyze weather compatibility for a specific task
   */
  private static analyzeTaskWeatherCompatibility(
    task: MaintenanceTask,
    weatherData: WeatherData,
    baseDate: Date
  ): WeatherSuggestion[] {
    const suggestions: WeatherSuggestion[] = [];
    
    // Analyze current conditions
    const currentSuggestion = this.analyzeCurrentConditions(task, weatherData, baseDate);
    if (currentSuggestion) {
      suggestions.push(currentSuggestion);
    }
    
    // Analyze forecast for next 5 days
    for (let i = 0; i < Math.min(5, weatherData.forecast.length); i++) {
      const forecast = weatherData.forecast[i];
      const forecastDate = addDays(baseDate, i + 1);
      
      const forecastSuggestion = this.analyzeForecastDay(task, forecast, forecastDate);
      if (forecastSuggestion) {
        suggestions.push(forecastSuggestion);
      }
    }
    
    return suggestions;
  }
  
  /**
   * Analyze current weather conditions for task suitability
   */
  private static analyzeCurrentConditions(
    task: MaintenanceTask,
    weatherData: WeatherData,
    date: Date
  ): WeatherSuggestion | null {
    const { current } = weatherData;
    const isOutdoorTask = this.isOutdoorTask(task);
    
    // Handle weather-dependent tasks
    if (task.weatherDependency === 'rainy' && current.weather === 'Rain') {
      return {
        taskId: task.id,
        taskName: task.name,
        priority: 'high',
        reason: `Perfect rainy conditions for ${task.category.toLowerCase()} tasks`,
        recommendedDate: date.toISOString(),
        weatherCondition: current.weather,
        confidence: 0.9,
        specialInstructions: 'Take advantage of natural water for cleaning tasks'
      };
    }
    
    if (task.weatherDependency === 'not_rainy' && current.weather !== 'Rain') {
      return {
        taskId: task.id,
        taskName: task.name,
        priority: this.calculatePriority(task, current.temp),
        reason: `Optimal dry conditions for ${task.category.toLowerCase()}`,
        recommendedDate: date.toISOString(),
        weatherCondition: current.weather,
        confidence: 0.8,
      };
    }
    
    if (task.weatherDependency === 'temperature_above_5' && current.temp > 5) {
      return {
        taskId: task.id,
        taskName: task.name,
        priority: this.calculatePriority(task, current.temp),
        reason: `Temperature ${current.temp}°C is suitable for outdoor maintenance`,
        recommendedDate: date.toISOString(),
        weatherCondition: current.weather,
        confidence: 0.85,
      };
    }
    
    // Special outdoor task logic
    if (isOutdoorTask) {
      if (current.temp < -5) {
        return {
          taskId: task.id,
          taskName: task.name,
          priority: 'low',
          reason: `Too cold (${current.temp}°C) for outdoor work - consider postponing`,
          recommendedDate: date.toISOString(),
          weatherCondition: current.weather,
          confidence: 0.3,
          specialInstructions: 'Wait for warmer weather or use heated equipment'
        };
      }
      
      if (current.windSpeed > 30) {
        return {
          taskId: task.id,
          taskName: task.name,
          priority: 'low',
          reason: `High winds (${current.windSpeed} km/h) not safe for outdoor maintenance`,
          recommendedDate: date.toISOString(),
          weatherCondition: current.weather,
          confidence: 0.2,
          specialInstructions: 'Wait for calmer conditions'
        };
      }
    }
    
    return null;
  }
  
  /**
   * Analyze a forecast day for task opportunities
   */
  private static analyzeForecastDay(
    task: MaintenanceTask,
    forecast: WeatherForecast,
    date: Date
  ): WeatherSuggestion | null {
    const isOutdoorTask = this.isOutdoorTask(task);
    
    // Perfect conditions detection
    const isPerfectDay = (
      forecast.weather === 'Clear' &&
      forecast.temp.max > 10 &&
      forecast.temp.max < 30 &&
      forecast.windSpeed < 20 &&
      forecast.humidity < 70
    );
    
    if (isPerfectDay && (task.weatherDependency === 'not_rainy' || task.weatherDependency === 'anytime')) {
      return {
        taskId: task.id,
        taskName: task.name,
        priority: 'high',
        reason: `Perfect weather conditions forecasted - clear skies, ${forecast.temp.max}°C`,
        recommendedDate: date.toISOString(),
        weatherCondition: forecast.weather,
        confidence: 0.95,
        specialInstructions: 'Ideal conditions for comprehensive maintenance work'
      };
    }
    
    // Rain opportunity for wash bays
    if (forecast.weather === 'Rain' && 
        task.category === 'Re-Wash' && 
        task.weatherDependency === 'rainy') {
      return {
        taskId: task.id,
        taskName: task.name,
        priority: 'medium',
        reason: `Rain forecasted - good for re-wash bay maintenance and testing`,
        recommendedDate: date.toISOString(),
        weatherCondition: forecast.weather,
        confidence: 0.8,
      };
    }
    
    // Temperature-sensitive tasks
    if (task.weatherDependency === 'temperature_above_5' && forecast.temp.min > 5) {
      return {
        taskId: task.id,
        taskName: task.name,
        priority: 'medium',
        reason: `Temperature will be ${forecast.temp.max}°C - suitable for temperature-sensitive work`,
        recommendedDate: date.toISOString(),
        weatherCondition: forecast.weather,
        confidence: 0.7,
      };
    }
    
    // Warn about bad conditions
    if (isOutdoorTask && (
      forecast.temp.max < -10 || 
      forecast.windSpeed > 40 ||
      forecast.precipitation > 20
    )) {
      return {
        taskId: task.id,
        taskName: task.name,
        priority: 'low',
        reason: `Poor conditions forecasted - postpone outdoor work`,
        recommendedDate: date.toISOString(),
        weatherCondition: forecast.weather,
        confidence: 0.9,
        alternativeDate: addDays(date, 1).toISOString(),
        specialInstructions: 'Consider rescheduling to a better day'
      };
    }
    
    return null;
  }
  
  /**
   * Determine if a task is outdoor work
   */
  private static isOutdoorTask(task: MaintenanceTask): boolean {
    const outdoorKeywords = [
      'exterior', 'outside', 'parking', 'sign', 'lighting', 'building exterior',
      'roof', 'gutters', 'windows exterior', 'pavement', 'landscaping'
    ];
    
    const taskText = `${task.name} ${task.notes || ''}`.toLowerCase();
    return outdoorKeywords.some(keyword => taskText.includes(keyword));
  }
  
  /**
   * Calculate task priority based on conditions
   */
  private static calculatePriority(task: MaintenanceTask, temperature: number): 'urgent' | 'high' | 'medium' | 'low' {
    if (task.isOverdue) return 'urgent';
    
    // Time-sensitive tasks get higher priority in good conditions
    if (task.frequency === 'morning' || task.frequency === 'evening') {
      return temperature > 15 ? 'high' : 'medium';
    }
    
    if (task.frequency === 'weekly') {
      return temperature > 10 ? 'medium' : 'low';
    }
    
    return 'medium';
  }
  
  /**
   * Get weather-based task insights
   */
  static getWeatherInsights(weatherData: WeatherData): string[] {
    const insights: string[] = [];
    const current = weatherData.current;
    const tomorrow = weatherData.forecast[0];
    
    // Current conditions insights
    if (current.temp < 0) {
      insights.push("❄️ Freezing temperatures - focus on indoor tasks and equipment maintenance");
    } else if (current.temp > 25) {
      insights.push("🌞 Great weather for outdoor maintenance - take advantage of warm conditions");
    }
    
    if (current.weather === 'Rain') {
      insights.push("🌧️ Rainy day perfect for re-wash bay testing and indoor equipment checks");
    }
    
    if (current.windSpeed > 25) {
      insights.push("💨 High winds - postpone outdoor signage and elevated work");
    }
    
    // Tomorrow's forecast insights
    if (tomorrow) {
      if (tomorrow.weather === 'Clear' && tomorrow.temp.max > 15) {
        insights.push(`✨ Tomorrow looks perfect for outdoor work - ${tomorrow.temp.max}°C and clear`);
      }
      
      if (tomorrow.weather === 'Rain' && current.weather !== 'Rain') {
        insights.push("🌦️ Rain expected tomorrow - complete outdoor tasks today");
      }
    }
    
    // Weekly outlook
    const clearDays = weatherData.forecast.filter(day => day.weather === 'Clear').length;
    if (clearDays >= 3) {
      insights.push(`📅 ${clearDays} clear days ahead - excellent week for major maintenance projects`);
    }
    
    return insights;
  }
}