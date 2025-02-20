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
import { Loader2, Thermometer, Clock, User, Plus, Pencil, Trash } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { MaintenanceTask } from "@shared/schema";

export default function Checklist() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: tasks, isLoading, error } = useQuery<MaintenanceTask[]>({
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

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/tasks/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({
        title: "Success",
        description: "Task deleted successfully",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center text-destructive">
        Error loading tasks: {error.message}
      </div>
    );
  }

  if (!tasks?.length) {
    return (
      <div className="text-center text-muted-foreground">
        No maintenance tasks found.
      </div>
    );
  }

  // Group tasks by category first, then by frequency
  const tasksByCategory = tasks.reduce((acc: Record<string, {
    tasks: MaintenanceTask[];
    incomplete: number;
  }>, task) => {
    if (!acc[task.category]) {
      acc[task.category] = {
        tasks: [],
        incomplete: 0
      };
    }
    acc[task.category].tasks.push(task);
    if (!task.completedAt) {
      acc[task.category].incomplete++;
    }
    return acc;
  }, {});

  const frequencies = ["morning", "evening", "weekly", "monthly"];
  const categories = ["Re-Wash", "Self-Serve/Vacuum", "Repairs", "Maintenance", "Special Jobs"];

  const renderTaskNote = (note: string | null) => {
    if (!note) return null;
    return (
      <p className="text-sm italic text-muted-foreground ml-8 mt-1">
        {note}
      </p>
    );
  };

  const renderTaskMetadata = (task: MaintenanceTask) => {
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

  const isTaskOverdue = (task: MaintenanceTask) => {
    return task.isOverdue || (
      !task.completedAt && 
      task.lastResetAt && 
      new Date(task.lastResetAt).getDate() < new Date().getDate()
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Maintenance Tasks</h2>
        {user?.role === "owner" && (
          <Button className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Task
          </Button>
        )}
      </div>

      <Accordion type="single" collapsible className="space-y-4">
        {categories.map((category) => {
          const categoryTasks = tasksByCategory[category];
          if (!categoryTasks?.tasks.length) return null;

          return (
            <AccordionItem key={category} value={category} className="border rounded-lg p-2">
              <AccordionTrigger className="flex items-center justify-between px-4">
                <div className="flex items-center gap-4">
                  <span className="capitalize font-semibold">{category}</span>
                  {categoryTasks.incomplete > 0 && (
                    <Badge variant="destructive" className="ml-2">
                      {categoryTasks.incomplete} incomplete
                    </Badge>
                  )}
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-6 p-4">
                  {frequencies.map((frequency) => {
                    const frequencyTasks = categoryTasks.tasks.filter(
                      (t) => t.frequency === frequency
                    );
                    if (!frequencyTasks.length) return null;

                    return (
                      <div key={frequency} className="space-y-4">
                        <h3 className="capitalize font-medium text-sm text-muted-foreground">
                          {frequency} Tasks
                        </h3>
                        {frequencyTasks.map((task) => (
                          <div 
                            key={task.id} 
                            className={cn(
                              "space-y-2 p-4 rounded-lg border",
                              isTaskOverdue(task) && "bg-red-50 border-red-200"
                            )}
                          >
                            <div className="flex items-start justify-between">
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
                                  <span className={cn(
                                    "flex-1",
                                    isTaskOverdue(task) && "font-bold"
                                  )}>
                                    {task.name}
                                    {isTaskOverdue(task) && (
                                      <span className="text-red-500 ml-2">
                                        (Incomplete Task)
                                      </span>
                                    )}
                                  </span>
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
                              {user?.role === "owner" && (
                                <div className="flex gap-2">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {/* TODO: Implement edit */}}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => deleteMutation.mutate(task.id)}
                                  >
                                    <Trash className="h-4 w-4" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}