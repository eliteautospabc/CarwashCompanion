import type { InsertNotification } from "./schema";

export type NotificationType = 
  | "urgent_issue"
  | "maintenance_alert" 
  | "feedback_alert"
  | "system_update"
  | "equipment_failure"
  | "task_overdue";

export type NotificationPriority = "urgent" | "high" | "normal" | "low";

export interface NotificationData {
  reportId?: number;
  taskId?: number;
  userId?: number;
  feedbackId?: number;
  equipmentName?: string;
  errorDetails?: string;
  actionRequired?: string;
  location?: string;
  estimatedDuration?: number;
}

export interface NotificationTrigger {
  type: NotificationType;
  title: string;
  message: string;
  priority: NotificationPriority;
  data?: NotificationData;
  targetUsers?: number[]; // If empty, sends to all owners
  expiresInMinutes?: number;
}

// Notification trigger functions
export class NotificationTriggers {
  static urgentIssueReported(reportId: number, reportType: string, description: string): NotificationTrigger {
    return {
      type: "urgent_issue",
      title: "🚨 Urgent Issue Reported",
      message: `${reportType} issue requires immediate attention: ${description.substring(0, 100)}${description.length > 100 ? '...' : ''}`,
      priority: "urgent",
      data: { 
        reportId,
        actionRequired: "Review and respond to urgent issue report",
      },
      expiresInMinutes: 60,
    };
  }

  static equipmentFailure(equipmentName: string, errorDetails: string, location?: string): NotificationTrigger {
    return {
      type: "equipment_failure",
      title: "⚠️ Equipment Failure",
      message: `${equipmentName} has failed${location ? ` at ${location}` : ''}. ${errorDetails}`,
      priority: "urgent",
      data: { 
        equipmentName,
        errorDetails,
        location,
        actionRequired: "Immediate maintenance required",
      },
      expiresInMinutes: 120,
    };
  }

  static maintenanceTaskOverdue(taskId: number, taskName: string, daysPastDue: number): NotificationTrigger {
    return {
      type: "task_overdue",
      title: "📋 Maintenance Task Overdue",
      message: `${taskName} is ${daysPastDue} days overdue. Please complete or reschedule.`,
      priority: daysPastDue > 7 ? "urgent" : daysPastDue > 3 ? "high" : "normal",
      data: { 
        taskId,
        actionRequired: "Complete overdue maintenance task",
      },
      expiresInMinutes: 1440, // 24 hours
    };
  }

  static negativeCustomerFeedback(feedbackId: number, customerName: string, sentiment: string): NotificationTrigger {
    return {
      type: "feedback_alert",
      title: "😟 Negative Customer Feedback",
      message: `${customerName || 'A customer'} left ${sentiment} feedback that requires attention.`,
      priority: sentiment === 'very negative' ? "urgent" : "high",
      data: { 
        feedbackId,
        actionRequired: "Review and respond to customer feedback",
      },
      expiresInMinutes: 720, // 12 hours
    };
  }

  static maintenanceScheduled(taskId: number, taskName: string, scheduledTime: Date): NotificationTrigger {
    const timeStr = scheduledTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return {
      type: "maintenance_alert",
      title: "🔧 Maintenance Scheduled",
      message: `${taskName} is scheduled for ${timeStr}. Prepare necessary materials and equipment.`,
      priority: "normal",
      data: { 
        taskId,
        actionRequired: "Prepare for scheduled maintenance",
      },
      expiresInMinutes: 480, // 8 hours
    };
  }

  static weatherAlert(condition: string, temperature: number, impact: string): NotificationTrigger {
    return {
      type: "system_update",
      title: "🌤️ Weather Alert",
      message: `${condition} (${temperature}°C) may impact operations. ${impact}`,
      priority: impact.toLowerCase().includes('severe') ? "high" : "normal",
      data: { 
        actionRequired: "Review weather-based operational adjustments",
      },
      expiresInMinutes: 360, // 6 hours
    };
  }

  static systemUpdate(title: string, message: string, actionRequired?: string): NotificationTrigger {
    return {
      type: "system_update",
      title: `📢 ${title}`,
      message,
      priority: "normal",
      data: actionRequired ? { actionRequired } : undefined,
      expiresInMinutes: 2880, // 48 hours
    };
  }
}

// Utility functions for notification management
export function shouldSendNotification(
  notificationType: NotificationType, 
  userSettings: { 
    urgentIssues: boolean;
    maintenanceAlerts: boolean; 
    feedbackAlerts: boolean;
    systemUpdates: boolean;
  }
): boolean {
  switch (notificationType) {
    case "urgent_issue":
    case "equipment_failure":
    case "task_overdue":
      return userSettings.urgentIssues;
    case "maintenance_alert":
      return userSettings.maintenanceAlerts;
    case "feedback_alert":
      return userSettings.feedbackAlerts;
    case "system_update":
      return userSettings.systemUpdates;
    default:
      return false;
  }
}

export function getNotificationIcon(type: NotificationType): string {
  switch (type) {
    case "urgent_issue":
    case "equipment_failure":
      return "🚨";
    case "maintenance_alert":
      return "🔧";
    case "feedback_alert":
      return "💬";
    case "system_update":
      return "📢";
    case "task_overdue":
      return "📋";
    default:
      return "🔔";
  }
}

export function getNotificationColor(priority: NotificationPriority): string {
  switch (priority) {
    case "urgent":
      return "#ef4444"; // red-500
    case "high":
      return "#f97316"; // orange-500
    case "normal":
      return "#3b82f6"; // blue-500
    case "low":
      return "#6b7280"; // gray-500
    default:
      return "#3b82f6";
  }
}