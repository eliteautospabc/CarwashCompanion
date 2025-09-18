import { useState } from "react";
import { Bell, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useNotifications } from "@/hooks/use-notifications";
import { NotificationItem } from "./notification-item";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export function NotificationBell() {
  const { notifications, unreadCount, markAllAsRead, isConnected } = useNotifications();
  const [showSettings, setShowSettings] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch notification settings
  const { data: settings } = useQuery({
    queryKey: ["/api/notifications/settings"],
  });

  // Update notification settings
  const updateSettingsMutation = useMutation({
    mutationFn: (updates: any) => apiRequest("/api/notifications/settings", {
      method: "PUT",
      body: JSON.stringify(updates),
      headers: {
        "Content-Type": "application/json",
      },
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/settings"] });
      toast({
        title: "Settings Updated",
        description: "Your notification preferences have been saved.",
      });
    },
  });

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      toast({
        title: "All notifications marked as read",
        description: "Your notifications have been cleared.",
      });
    } catch (error) {
      console.error("Error marking all as read:", error);
    }
  };

  const handleSettingChange = (key: string, value: boolean) => {
    updateSettingsMutation.mutate({
      [key]: value,
    });
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className="relative"
          data-testid="notification-bell"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs"
              data-testid="notification-badge"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end" data-testid="notification-popover">
        <div className="p-4 border-b">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Notifications</h3>
            <div className="flex items-center gap-2">
              {!isConnected && (
                <div className="flex items-center gap-1 text-sm text-yellow-600">
                  <div className="w-2 h-2 rounded-full bg-yellow-500" />
                  Offline
                </div>
              )}
              {isConnected && (
                <div className="flex items-center gap-1 text-sm text-green-600">
                  <div className="w-2 h-2 rounded-full bg-green-500" />
                  Live
                </div>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowSettings(!showSettings)}
                data-testid="notification-settings-btn"
              >
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          </div>
          
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllAsRead}
              className="mt-2 w-full"
              data-testid="mark-all-read-btn"
            >
              Mark all as read ({unreadCount})
            </Button>
          )}
        </div>

        {showSettings && (
          <div className="p-4 border-b bg-gray-50 dark:bg-gray-800">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Notification Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="urgent-issues" className="text-sm">Urgent Issues</Label>
                  <Switch
                    id="urgent-issues"
                    checked={settings?.urgentIssues || false}
                    onCheckedChange={(checked) => handleSettingChange("urgentIssues", checked)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="maintenance-alerts" className="text-sm">Maintenance Alerts</Label>
                  <Switch
                    id="maintenance-alerts"
                    checked={settings?.maintenanceAlerts || false}
                    onCheckedChange={(checked) => handleSettingChange("maintenanceAlerts", checked)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="feedback-alerts" className="text-sm">Feedback Alerts</Label>
                  <Switch
                    id="feedback-alerts"
                    checked={settings?.feedbackAlerts || false}
                    onCheckedChange={(checked) => handleSettingChange("feedbackAlerts", checked)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="system-updates" className="text-sm">System Updates</Label>
                  <Switch
                    id="system-updates"
                    checked={settings?.systemUpdates || false}
                    onCheckedChange={(checked) => handleSettingChange("systemUpdates", checked)}
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <Label htmlFor="push-notifications" className="text-sm">Push Notifications</Label>
                  <Switch
                    id="push-notifications"
                    checked={settings?.pushNotifications || false}
                    onCheckedChange={(checked) => handleSettingChange("pushNotifications", checked)}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        <ScrollArea className="max-h-96">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-gray-500" data-testid="no-notifications">
              <Bell className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>No notifications yet</p>
              <p className="text-sm">You'll see urgent issues and updates here</p>
            </div>
          ) : (
            <div className="divide-y" data-testid="notifications-list">
              {notifications.map((notification) => (
                <NotificationItem 
                  key={notification.id} 
                  notification={notification} 
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}