import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { useWeather } from "@/hooks/use-weather";
import { NotificationBell } from "@/components/notifications/notification-bell";

export default function Header() {
  const { user, logoutMutation } = useAuth();
  const { data: weather } = useWeather();

  return (
    <header className="bg-white border-b">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-bold">Elite Auto Spa</h1>
          <p className="text-sm text-muted-foreground">9215 120 Street, Delta</p>
          <p className="text-sm text-muted-foreground">604-585-9445</p>
        </div>

        <div className="flex items-center space-x-8">
          {weather && (
            <div className="text-sm">
              <span className="font-medium">{weather.temperature}°C</span>
              <span className="text-muted-foreground ml-2">
                {weather.description}
              </span>
            </div>
          )}

          <div className="flex items-center space-x-4">
            {user?.role === "owner" && <NotificationBell />}
            <span className="text-sm font-medium">
              {user?.username} ({user?.role})
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
            >
              Logout
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
