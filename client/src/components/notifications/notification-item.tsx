import { formatDistance } from "date-fns";
import { Archive, Check, CheckCheck, AlertCircle, Wrench, MessageCircle, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNotifications } from "@/hooks/use-notifications";
import { getNotificationIcon, getNotificationColor } from "@shared/notification-service";
import type { Notification } from "@shared/schema";

interface NotificationItemProps {
  notification: Notification;
}

export function NotificationItem({ notification }: NotificationItemProps) {
  const { markAsRead, archiveNotification } = useNotifications();

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "urgent_issue":
      case "equipment_failure":
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case "maintenance_alert":
      case "task_overdue":
        return <Wrench className="h-4 w-4 text-orange-500" />;
      case "feedback_alert":
        return <MessageCircle className="h-4 w-4 text-blue-500" />;
      case "system_update":
        return <Bell className="h-4 w-4 text-green-500" />;
      default:
        return <Bell className="h-4 w-4 text-gray-500" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent":
        return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
      case "high":
        return "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200";
      case "normal":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
      case "low":
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200";
      default:
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
    }
  };

  const handleMarkAsRead = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await markAsRead(notification.id);
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  const handleArchive = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await archiveNotification(notification.id);
    } catch (error) {
      console.error("Failed to archive notification:", error);
    }
  };

  const formatTime = (date: string | Date) => {
    const notificationDate = typeof date === 'string' ? new Date(date) : date;
    return formatDistance(notificationDate, new Date(), { addSuffix: true });
  };

  const data = notification.data ? JSON.parse(notification.data as string) : null;

  return (
    <div 
      className={`p-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${
        !notification.isRead ? 'bg-blue-50 dark:bg-blue-950 border-l-4 border-blue-500' : ''
      }`}
      data-testid={`notification-${notification.id}`}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-1">
          {getTypeIcon(notification.type)}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                  {notification.title}
                </p>
                {!notification.isRead && (
                  <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />
                )}
              </div>
              
              <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                {notification.message}
              </p>
              
              <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                <span>{formatTime(notification.createdAt)}</span>
                {notification.priority && (
                  <Badge 
                    variant="secondary" 
                    className={`text-xs ${getPriorityColor(notification.priority)}`}
                  >
                    {notification.priority}
                  </Badge>
                )}
              </div>

              {data?.actionRequired && (
                <div className="mt-2 text-xs text-orange-600 dark:text-orange-400 font-medium">
                  Action Required: {data.actionRequired}
                </div>
              )}
            </div>
            
            <div className="flex items-center gap-1 flex-shrink-0">
              {!notification.isRead && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleMarkAsRead}
                  className="h-8 w-8 p-0"
                  title="Mark as read"
                  data-testid={`mark-read-${notification.id}`}
                >
                  <Check className="h-3 w-3" />
                </Button>
              )}
              
              <Button
                variant="ghost"
                size="sm"
                onClick={handleArchive}
                className="h-8 w-8 p-0"
                title="Archive"
                data-testid={`archive-${notification.id}`}
              >
                <Archive className="h-3 w-3" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {data && (
        <div className="mt-3 ml-7">
          <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-3 text-sm">
            <div className="space-y-1">
              {data.reportId && (
                <div className="text-gray-600 dark:text-gray-400">
                  Report ID: <span className="font-mono">{data.reportId}</span>
                </div>
              )}
              {data.taskId && (
                <div className="text-gray-600 dark:text-gray-400">
                  Task ID: <span className="font-mono">{data.taskId}</span>
                </div>
              )}
              {data.feedbackId && (
                <div className="text-gray-600 dark:text-gray-400">
                  Feedback ID: <span className="font-mono">{data.feedbackId}</span>
                </div>
              )}
              {data.equipmentName && (
                <div className="text-gray-600 dark:text-gray-400">
                  Equipment: <span className="font-medium">{data.equipmentName}</span>
                </div>
              )}
              {data.location && (
                <div className="text-gray-600 dark:text-gray-400">
                  Location: <span className="font-medium">{data.location}</span>
                </div>
              )}
              {data.estimatedDuration && (
                <div className="text-gray-600 dark:text-gray-400">
                  Estimated Duration: <span className="font-medium">{data.estimatedDuration} minutes</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}