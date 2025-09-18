import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useToast } from "@/hooks/use-toast";

interface OfflineContextType {
  isOnline: boolean;
  isOffline: boolean;
  queuedOperations: number;
  syncInProgress: boolean;
  registerServiceWorker: () => Promise<void>;
  clearOfflineQueue: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextType | null>(null);

interface OfflineProviderProps {
  children: ReactNode;
}

export function OfflineProvider({ children }: OfflineProviderProps) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queuedOperations, setQueuedOperations] = useState(0);
  const [syncInProgress, setSyncInProgress] = useState(false);
  const [serviceWorker, setServiceWorker] = useState<ServiceWorkerRegistration | null>(null);
  const { toast } = useToast();

  // Register service worker
  const registerServiceWorker = async () => {
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/'
        });
        
        console.log('Service Worker registered successfully:', registration);
        setServiceWorker(registration);

        // Listen for service worker messages
        navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);

        // Register for background sync
        if ('sync' in window.ServiceWorkerRegistration.prototype) {
          console.log('Background sync supported');
        }

        toast({
          title: "Offline Mode Ready",
          description: "App will work even without internet connection.",
        });
      } catch (error) {
        console.error('Service Worker registration failed:', error);
        toast({
          title: "Offline Mode Unavailable",
          description: "Could not enable offline functionality.",
          variant: "destructive",
        });
      }
    }
  };

  // Handle messages from service worker
  const handleServiceWorkerMessage = (event: MessageEvent) => {
    const { data } = event;
    
    if (data.type === 'OFFLINE_SYNC_COMPLETE') {
      setSyncInProgress(false);
      const successful = data.results.filter((r: any) => r.success).length;
      const failed = data.results.length - successful;
      
      if (successful > 0) {
        toast({
          title: "Offline Changes Synced",
          description: `${successful} operation${successful > 1 ? 's' : ''} synced successfully.`,
        });
      }
      
      if (failed > 0) {
        toast({
          title: "Some Changes Failed to Sync",
          description: `${failed} operation${failed > 1 ? 's' : ''} could not be synced.`,
          variant: "destructive",
        });
      }
    } else if (data.type === 'QUEUE_UPDATED') {
      // Immediate queue length update from service worker
      setQueuedOperations(data.queueLength || 0);
    }
  };

  // Clear offline queue
  const clearOfflineQueue = async () => {
    if (serviceWorker && serviceWorker.active) {
      const messageChannel = new MessageChannel();
      
      return new Promise((resolve) => {
        messageChannel.port1.onmessage = () => {
          setQueuedOperations(0);
          toast({
            title: "Queue Cleared",
            description: "All pending operations have been removed.",
          });
          resolve();
        };
        
        serviceWorker.active!.postMessage(
          { type: 'CLEAR_OFFLINE_QUEUE' },
          [messageChannel.port2]
        );
      });
    }
  };

  // Get offline status from service worker
  const updateOfflineStatus = async () => {
    if (serviceWorker && serviceWorker.active) {
      const messageChannel = new MessageChannel();
      
      messageChannel.port1.onmessage = (event) => {
        const { queueLength } = event.data;
        setQueuedOperations(queueLength || 0);
      };
      
      serviceWorker.active.postMessage(
        { type: 'GET_OFFLINE_STATUS' },
        [messageChannel.port2]
      );
    }
  };

  // Monitor online/offline status
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setSyncInProgress(true);
      toast({
        title: "Back Online",
        description: "Syncing your offline changes...",
      });
      
      // Trigger background sync
      if (serviceWorker && 'sync' in serviceWorker) {
        (serviceWorker as any).sync?.register('offline-sync').catch(console.error);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setSyncInProgress(false);
      toast({
        title: "You're Offline",
        description: "Your changes will be saved and synced when connection is restored.",
        variant: "destructive",
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [serviceWorker, toast]);

  // Update offline status periodically
  useEffect(() => {
    const interval = setInterval(updateOfflineStatus, 5000);
    return () => clearInterval(interval);
  }, [serviceWorker]);

  // Initialize service worker on mount
  useEffect(() => {
    registerServiceWorker();
  }, []);

  const value: OfflineContextType = {
    isOnline,
    isOffline: !isOnline,
    queuedOperations,
    syncInProgress,
    registerServiceWorker,
    clearOfflineQueue,
  };

  return (
    <OfflineContext.Provider value={value}>
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline() {
  const context = useContext(OfflineContext);
  if (!context) {
    throw new Error('useOffline must be used within an OfflineProvider');
  }
  return context;
}