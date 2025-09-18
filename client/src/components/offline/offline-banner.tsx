import { AlertCircle, Wifi, WifiOff, Clock, Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useOffline } from "@/hooks/use-offline";

export function OfflineBanner() {
  const { isOffline, isOnline, queuedOperations, syncInProgress, clearOfflineQueue } = useOffline();

  if (isOnline && queuedOperations === 0) {
    return null;
  }

  if (isOffline) {
    return (
      <Alert className="border-orange-200 bg-orange-50 dark:bg-orange-950 dark:border-orange-800">
        <WifiOff className="h-4 w-4 text-orange-600" />
        <AlertDescription className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            <span className="font-medium text-orange-800 dark:text-orange-200">
              You're currently offline
            </span>
            {queuedOperations > 0 && (
              <Badge variant="outline" className="border-orange-300 text-orange-700 dark:border-orange-700 dark:text-orange-300">
                <Clock className="h-3 w-3 mr-1" />
                {queuedOperations} pending
              </Badge>
            )}
          </div>
          
          {queuedOperations > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-orange-600 dark:text-orange-400">
                Changes will sync when connection is restored
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearOfflineQueue}
                className="h-8 text-orange-600 hover:text-orange-700 hover:bg-orange-100 dark:text-orange-400 dark:hover:bg-orange-900"
                data-testid="clear-queue-btn"
              >
                <Trash2 className="h-4 w-4" />
                Clear Queue
              </Button>
            </div>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  if (syncInProgress) {
    return (
      <Alert className="border-blue-200 bg-blue-50 dark:bg-blue-950 dark:border-blue-800">
        <Wifi className="h-4 w-4 text-blue-600" />
        <AlertDescription className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            <span className="font-medium text-blue-800 dark:text-blue-200">
              Back online - syncing your changes...
            </span>
            <div className="animate-spin h-4 w-4 border-2 border-blue-600 border-t-transparent rounded-full" />
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  if (queuedOperations > 0) {
    return (
      <Alert className="border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800">
        <AlertCircle className="h-4 w-4 text-green-600" />
        <AlertDescription className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            <span className="font-medium text-green-800 dark:text-green-200">
              Connected
            </span>
            <Badge variant="outline" className="border-green-300 text-green-700 dark:border-green-700 dark:text-green-300">
              {queuedOperations} items waiting to sync
            </Badge>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={clearOfflineQueue}
            className="h-8 text-green-600 hover:text-green-700 hover:bg-green-100 dark:text-green-400 dark:hover:bg-green-900"
          >
            <Trash2 className="h-4 w-4" />
            Clear Queue
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return null;
}