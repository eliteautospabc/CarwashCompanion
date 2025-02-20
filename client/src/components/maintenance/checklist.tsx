import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { format } from "date-fns";
import { Thermometer, Clock, User } from "lucide-react";

export default function Checklist() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: tasks } = useQuery({
    queryKey: ["/api/tasks"],
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, completed }: { id: number; completed: boolean }) => {
      const endpoint = completed ? `/api/tasks/${id}/complete` : `/api/tasks/${id}/uncomplete`;
      const res = await apiRequest("POST", endpoint);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const tasksByFrequency = tasks?.reduce((acc: any, task) => {
    if (!acc[task.frequency]) {
      acc[task.frequency] = [];
    }
    acc[task.frequency].push(task);
    return acc;
  }, {});

  const renderTaskNote = (note: string) => {
    if (!note) return null;
    return (
      <p className="text-sm italic text-muted-foreground ml-8 mt-1">
        {note}
      </p>
    );
  };

  const renderTaskMetadata = (task: any) => {
    if (!task.completedAt) return null;

    return (
      <div className="flex items-center space-x-2 text-sm text-muted-foreground ml-8">
        <Clock className="h-4 w-4" />
        <span>Completed: {format(new Date(task.completedAt), "MMM d, yyyy HH:mm")}</span>
        <User className="h-4 w-4 ml-2" />
        <span>By: {task.completedBy}</span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <Accordion type="single" collapsible>
        {["morning", "evening", "weekly", "monthly"].map((frequency) => (
          <AccordionItem key={frequency} value={frequency}>
            <AccordionTrigger className="capitalize">
              {frequency} Tasks
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-4">
                {tasksByFrequency?.[frequency]?.map((task: any) => (
                  <div key={task.id} className="space-y-2">
                    <div className="flex items-start space-x-2">
                      <Checkbox
                        checked={!!task.completedAt}
                        onCheckedChange={(checked) =>
                          updateMutation.mutate({
                            id: task.id,
                            completed: !!checked,
                          })
                        }
                        disabled={updateMutation.isPending}
                      />
                      <div className="flex-1">
                        <span className="flex-1">{task.name}</span>
                        {task.weatherDependency !== "anytime" && (
                          <div className="flex items-center text-sm text-muted-foreground mt-1">
                            {task.weatherDependency === "temperature_above_5" && (
                              <>
                                <Thermometer className="h-4 w-4 mr-1" />
                                <span>Only when temperature is above 5°C</span>
                              </>
                            )}
                          </div>
                        )}
                        {renderTaskNote(task.notes)}
                        {renderTaskMetadata(task)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}