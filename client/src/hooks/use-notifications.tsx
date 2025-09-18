import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { io, Socket } from "socket.io-client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { getNotificationIcon, getNotificationColor } from "@shared/notification-service";
import type { Notification } from "@shared/schema";

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  isConnected: boolean;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  archiveNotification: (id: number) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications must be used within a NotificationProvider");
  }
  return context;
}

interface NotificationProviderProps {
  children: ReactNode;
  userId: number;
}

export function NotificationProvider({ children, userId }: NotificationProviderProps) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch notifications from API
  const { data: notificationData } = useQuery<{ notifications: Notification[]; unreadCount: number }>({
    queryKey: ["/api/notifications"],
    enabled: !!userId,
  });

  const notifications = notificationData?.notifications || [];

  // Mark notification as read
  const markAsReadMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("POST", `/api/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
    },
  });

  // Mark all notifications as read
  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/notifications/read-all");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      setUnreadCount(0);
    },
  });

  // Archive notification
  const archiveMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("POST", `/api/notifications/${id}/archive`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
    },
  });

  // Setup WebSocket connection
  useEffect(() => {
    if (!userId) return;

    const newSocket = io(window.location.origin, {
      transports: ["websocket", "polling"],
    });

    newSocket.on("connect", () => {
      console.log("Connected to notification server");
      setIsConnected(true);
      // No need to authenticate - server uses session
    });

    newSocket.on("disconnect", () => {
      console.log("Disconnected from notification server");
      setIsConnected(false);
    });

    // Handle new notifications
    newSocket.on("new_notification", (notification: any) => {
      console.log("Received new notification:", notification);
      
      // Show toast notification
      const icon = getNotificationIcon(notification.type);
      const color = getNotificationColor(notification.priority);
      
      toast({
        title: `${icon} ${notification.title}`,
        description: notification.message,
        variant: notification.priority === "urgent" ? "destructive" : "default",
        duration: notification.priority === "urgent" ? 8000 : 5000,
      });

      // Refresh notifications list
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
    });

    // Handle notification count updates
    newSocket.on("notification_count", ({ unreadCount: count }: { unreadCount: number }) => {
      setUnreadCount(count);
    });

    newSocket.on("connect_error", (error) => {
      console.error("Socket connection error:", error);
      setIsConnected(false);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [userId, queryClient]);

  // Update unread count from API data
  useEffect(() => {
    if (notificationData?.unreadCount !== undefined) {
      setUnreadCount(notificationData.unreadCount);
    } else if (notificationData?.notifications) {
      // Fallback: calculate from notifications array
      const unreadNotifications = notificationData.notifications.filter(n => !n.isRead);
      setUnreadCount(unreadNotifications.length);
    }
  }, [notificationData]);

  const contextValue: NotificationContextType = {
    notifications,
    unreadCount,
    isConnected,
    markAsRead: async (id: number) => {
      await markAsReadMutation.mutateAsync(id);
    },
    markAllAsRead: async () => {
      await markAllAsReadMutation.mutateAsync();
    },
    archiveNotification: async (id: number) => {
      await archiveMutation.mutateAsync(id);
    },
  };

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
}