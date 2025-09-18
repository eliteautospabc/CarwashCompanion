import { type MaintenanceTask } from "@shared/schema";
import { format, addDays, addWeeks, addMonths, isAfter, differenceInHours, startOfDay, endOfDay, addHours } from 'date-fns';

/**
 * Smart Scheduling System for Elite Auto Spa
 * Provides intelligent task scheduling, reset cycles, and optimization recommendations
 */

export interface SchedulingRecommendation {
  taskId: number;
  taskName: string;
  recommendedTime: Date;
  priority: 'urgent' | 'high' | 'medium' | 'low';
  reason: string;
  weatherDependency?: string;
}

export interface ScheduleOptimization {
  suggestedSequence: number[];
  estimatedDuration: number;
  weatherSuitability: 'optimal' | 'good' | 'poor' | 'unsuitable';
  recommendations: string[];
}

export interface TaskPattern {
  taskId: number;
  averageCompletionTime: number; // hours from reset
  completionRate: number; // percentage
  weatherPreference: string[];
  historicalDelays: number; // average hours late
}

export class SmartScheduler {
  /**
   * Determines if a task is overdue based on its frequency and last reset time
   */
  static isTaskOverdue(task: MaintenanceTask): boolean {
    if (task.completedAt) return false; // Already completed
    
    const now = new Date();
    const resetTime = new Date(task.lastResetAt);
    
    switch (task.frequency) {
      case 'morning':
        // Morning tasks are overdue if not completed by 2 PM same day
        const morningDeadline = new Date(resetTime);
        morningDeadline.setHours(14, 0, 0, 0);
        return isAfter(now, morningDeadline);
        
      case 'evening':
        // Evening tasks are overdue if not completed by 11 PM same day
        const eveningDeadline = new Date(resetTime);
        eveningDeadline.setHours(23, 0, 0, 0);
        return isAfter(now, eveningDeadline);
        
      case 'weekly':
        // Weekly tasks are overdue after 8 days
        return differenceInHours(now, resetTime) > (7 * 24 + 24);
        
      case 'monthly':
        // Monthly tasks are overdue after 32 days
        return differenceInHours(now, resetTime) > (30 * 24 + 48);
        
      default:
        return false;
    }
  }

  /**
   * Calculates when a task should be reset based on its frequency
   */
  static getNextResetTime(task: MaintenanceTask): Date {
    const lastReset = new Date(task.lastResetAt);
    
    switch (task.frequency) {
      case 'morning':
        // Reset every morning at 6 AM
        const nextMorning = addDays(lastReset, 1);
        nextMorning.setHours(6, 0, 0, 0);
        return nextMorning;
        
      case 'evening':
        // Reset every evening at 6 PM
        const nextEvening = addDays(lastReset, 1);
        nextEvening.setHours(18, 0, 0, 0);
        return nextEvening;
        
      case 'weekly':
        // Reset every week at the same time
        return addWeeks(lastReset, 1);
        
      case 'monthly':
        // Reset every month at the same time
        return addMonths(lastReset, 1);
        
      default:
        return addDays(lastReset, 1);
    }
  }

  /**
   * Generates scheduling recommendations based on task urgency and patterns
   */
  static generateRecommendations(
    tasks: MaintenanceTask[], 
    weatherCondition?: string,
    currentTemperature?: number
  ): SchedulingRecommendation[] {
    const now = new Date();
    const recommendations: SchedulingRecommendation[] = [];
    
    tasks.forEach(task => {
      if (task.completedAt) return; // Skip completed tasks
      
      const isOverdue = this.isTaskOverdue(task);
      const hoursSinceReset = differenceInHours(now, new Date(task.lastResetAt));
      
      // Determine priority
      let priority: 'urgent' | 'high' | 'medium' | 'low' = 'medium';
      let reason = '';
      let recommendedTime = new Date();
      
      if (isOverdue) {
        priority = 'urgent';
        reason = `Task is overdue by ${Math.floor(hoursSinceReset - this.getExpectedCompletionHours(task.frequency))} hours`;
        recommendedTime = now; // Do immediately
      } else if (task.weatherDependency !== 'anytime' && weatherCondition) {
        const isWeatherSuitable = this.isWeatherSuitable(task.weatherDependency, weatherCondition, currentTemperature);
        
        if (isWeatherSuitable) {
          priority = 'high';
          reason = 'Optimal weather conditions for this task';
          recommendedTime = this.getOptimalTimeForWeather(task.frequency);
        } else {
          priority = 'low';
          reason = 'Weather conditions not suitable - consider postponing';
          recommendedTime = addDays(now, 1); // Try tomorrow
        }
      } else {
        // Standard priority based on frequency and time since reset
        const expectedHours = this.getExpectedCompletionHours(task.frequency);
        const urgencyRatio = hoursSinceReset / expectedHours;
        
        if (urgencyRatio > 0.8) {
          priority = 'high';
          reason = 'Task should be completed soon to avoid becoming overdue';
          recommendedTime = addHours(now, 2);
        } else if (urgencyRatio > 0.5) {
          priority = 'medium';
          reason = 'Task is on schedule for completion';
          recommendedTime = this.getOptimalTimeForFrequency(task.frequency);
        } else {
          priority = 'low';
          reason = 'Task has plenty of time before deadline';
          recommendedTime = this.getOptimalTimeForFrequency(task.frequency);
        }
      }
      
      recommendations.push({
        taskId: task.id,
        taskName: task.name,
        recommendedTime,
        priority,
        reason,
        weatherDependency: task.weatherDependency !== 'anytime' ? task.weatherDependency : undefined
      });
    });
    
    // Sort by priority and time
    return recommendations.sort((a, b) => {
      const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
      const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
      if (priorityDiff !== 0) return priorityDiff;
      
      return a.recommendedTime.getTime() - b.recommendedTime.getTime();
    });
  }

  /**
   * Optimizes the sequence of tasks for maximum efficiency
   */
  static optimizeTaskSequence(
    tasks: MaintenanceTask[], 
    availableHours: number = 8,
    weatherCondition?: string,
    temperature?: number
  ): ScheduleOptimization {
    const incompleteTasks = tasks.filter(task => !task.completedAt);
    const recommendations = this.generateRecommendations(incompleteTasks, weatherCondition, temperature);
    
    // Group tasks by location/category for efficiency
    const tasksByCategory = this.groupTasksByCategory(incompleteTasks);
    
    // Create optimized sequence
    const suggestedSequence: number[] = [];
    let estimatedDuration = 0;
    const usedRecommendations = new Set<string>();
    
    // First, add urgent and high priority tasks
    recommendations
      .filter(rec => rec.priority === 'urgent' || rec.priority === 'high')
      .forEach(rec => {
        if (!usedRecommendations.has(rec.taskName)) {
          suggestedSequence.push(rec.taskId);
          estimatedDuration += this.getEstimatedTaskDuration(rec.taskName);
          usedRecommendations.add(rec.taskName);
        }
      });
    
    // Then add medium priority tasks if time allows
    recommendations
      .filter(rec => rec.priority === 'medium')
      .forEach(rec => {
        if (!usedRecommendations.has(rec.taskName) && estimatedDuration + this.getEstimatedTaskDuration(rec.taskName) <= availableHours * 60) {
          suggestedSequence.push(rec.taskId);
          estimatedDuration += this.getEstimatedTaskDuration(rec.taskName);
          usedRecommendations.add(rec.taskName);
        }
      });
    
    // Determine weather suitability
    const weatherSuitability = this.assessWeatherSuitability(incompleteTasks, weatherCondition, temperature);
    
    // Generate optimization recommendations
    const optimizationRecommendations = this.generateOptimizationRecommendations(
      incompleteTasks, 
      suggestedSequence, 
      weatherSuitability
    );
    
    return {
      suggestedSequence,
      estimatedDuration,
      weatherSuitability,
      recommendations: optimizationRecommendations
    };
  }

  // Helper methods
  private static getExpectedCompletionHours(frequency: string): number {
    switch (frequency) {
      case 'morning': return 8; // Complete by 2 PM (8 hours after 6 AM)
      case 'evening': return 5; // Complete by 11 PM (5 hours after 6 PM)  
      case 'weekly': return 7 * 24; // 7 days
      case 'monthly': return 30 * 24; // 30 days
      default: return 24;
    }
  }

  private static isWeatherSuitable(
    weatherDependency: string, 
    weatherCondition: string, 
    temperature?: number
  ): boolean {
    switch (weatherDependency) {
      case 'rainy':
        return weatherCondition.toLowerCase().includes('rain');
      case 'not_rainy':
        return !weatherCondition.toLowerCase().includes('rain');
      case 'temperature_above_5':
        return temperature !== undefined && temperature > 5;
      default:
        return true;
    }
  }

  private static getOptimalTimeForWeather(frequency: string): Date {
    const now = new Date();
    
    if (frequency === 'morning') {
      const optimal = new Date(now);
      optimal.setHours(8, 0, 0, 0); // 8 AM
      return optimal;
    } else if (frequency === 'evening') {
      const optimal = new Date(now);
      optimal.setHours(19, 0, 0, 0); // 7 PM
      return optimal;
    }
    
    return addHours(now, 1);
  }

  private static getOptimalTimeForFrequency(frequency: string): Date {
    const now = new Date();
    
    switch (frequency) {
      case 'morning':
        const morning = new Date(now);
        morning.setHours(9, 0, 0, 0); // 9 AM
        return morning;
      case 'evening':
        const evening = new Date(now);
        evening.setHours(20, 0, 0, 0); // 8 PM
        return evening;
      case 'weekly':
        return addDays(now, 1); // Tomorrow
      case 'monthly':
        return addDays(now, 7); // Next week
      default:
        return addHours(now, 2);
    }
  }

  private static groupTasksByCategory(tasks: MaintenanceTask[]): Record<string, MaintenanceTask[]> {
    return tasks.reduce((groups, task) => {
      const category = task.category || 'Other';
      if (!groups[category]) groups[category] = [];
      groups[category].push(task);
      return groups;
    }, {} as Record<string, MaintenanceTask[]>);
  }

  private static getEstimatedTaskDuration(taskName: string): number {
    // Estimate duration in minutes based on task complexity
    const complexTasks = ['check equipment room', 'check automatic washes', 'clean'];
    const quickTasks = ['turn on', 'input', 'open', 'close'];
    
    const taskLower = taskName.toLowerCase();
    
    if (complexTasks.some(complex => taskLower.includes(complex))) return 30;
    if (quickTasks.some(quick => taskLower.includes(quick))) return 5;
    
    return 15; // Default 15 minutes
  }

  private static assessWeatherSuitability(
    tasks: MaintenanceTask[], 
    weatherCondition?: string, 
    temperature?: number
  ): 'optimal' | 'good' | 'poor' | 'unsuitable' {
    if (!weatherCondition || temperature === undefined) return 'good';
    
    const weatherDependentTasks = tasks.filter(task => task.weatherDependency !== 'anytime');
    if (weatherDependentTasks.length === 0) return 'optimal';
    
    const suitableTasks = weatherDependentTasks.filter(task => 
      this.isWeatherSuitable(task.weatherDependency, weatherCondition, temperature)
    );
    
    const suitabilityRatio = suitableTasks.length / weatherDependentTasks.length;
    
    if (suitabilityRatio >= 0.9) return 'optimal';
    if (suitabilityRatio >= 0.7) return 'good';  
    if (suitabilityRatio >= 0.4) return 'poor';
    return 'unsuitable';
  }

  private static generateOptimizationRecommendations(
    tasks: MaintenanceTask[], 
    sequence: number[], 
    weatherSuitability: string
  ): string[] {
    const recommendations: string[] = [];
    
    if (sequence.length === 0) {
      recommendations.push("All tasks are completed or no urgent tasks found");
      return recommendations;
    }
    
    // Weather recommendations
    if (weatherSuitability === 'optimal') {
      recommendations.push("Excellent weather conditions - perfect time for outdoor maintenance tasks");
    } else if (weatherSuitability === 'poor' || weatherSuitability === 'unsuitable') {
      recommendations.push("Consider postponing weather-dependent tasks until conditions improve");
    }
    
    // Sequence recommendations
    const urgentCount = tasks.filter(task => this.isTaskOverdue(task)).length;
    if (urgentCount > 0) {
      recommendations.push(`${urgentCount} overdue task(s) require immediate attention`);
    }
    
    // Efficiency recommendations
    const categories = Array.from(new Set(tasks.map(task => task.category)));
    if (categories.length > 1) {
      recommendations.push("Group tasks by location/category to minimize travel time");
    }
    
    return recommendations;
  }
}

// Note: addHours is now imported from date-fns above