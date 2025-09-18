import { Wifi, WifiOff, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useOffline } from "@/hooks/use-offline";
import { cn } from "@/lib/utils";

interface OfflineIndicatorProps {
  className?: string;
  showText?: boolean;
}

export function OfflineIndicator({ className, showText = true }: OfflineIndicatorProps) {
  const { isOffline, isOnline, queuedOperations, syncInProgress } = useOffline();

  if (isOnline && queuedOperations === 0 && !syncInProgress) {
    return null;
  }

  return (
    <div className={cn("flex items-center gap-2", className)} data-testid="offline-indicator">
      {isOffline && (
        <>
          <WifiOff className="h-4 w-4 text-red-500" />
          {showText && (
            <Badge variant="destructive" className="text-xs">
              Offline
            </Badge>
          )}
          {queuedOperations > 0 && (
            <Badge variant="outline" className="text-xs border-orange-300 text-orange-700">
              <Clock className="h-3 w-3 mr-1" />
              {queuedOperations}
            </Badge>
          )}
        </>
      )}
      
      {syncInProgress && (
        <>
          <div className="animate-spin h-4 w-4 border-2 border-blue-500 border-t-transparent rounded-full" />
          {showText && (
            <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-700">
              Syncing
            </Badge>
          )}
        </>
      )}
      
      {isOnline && queuedOperations > 0 && !syncInProgress && (
        <>
          <Wifi className="h-4 w-4 text-green-500" />
          {showText && (
            <Badge variant="outline" className="text-xs border-green-300 text-green-700">
              <Clock className="h-3 w-3 mr-1" />
              {queuedOperations} pending
            </Badge>
          )}
        </>
      )}
    </div>
  );
}