import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function SiteMaintenance() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const initializeMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/tasks/initialize");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({
        title: "Success",
        description: "Maintenance tasks have been initialized",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Site Maintenance</h1>
      
      <Card>
        <CardHeader>
          <CardTitle>Initialize Maintenance Tasks</CardTitle>
          <CardDescription>
            Create a default set of maintenance tasks for the car wash.
            This will set up morning, evening, weekly, and monthly tasks.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button 
            onClick={() => initializeMutation.mutate()}
            disabled={initializeMutation.isPending}
          >
            Initialize Tasks
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
