"use strict";
import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { CameraCapture } from "@/components/camera-capture";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { format } from "date-fns";
import {
  Loader2,
  Plus,
  Pencil,
  Trash,
  CloudRain,
  Sun,
  Thermometer,
  Clock,
  User,
  MoveUp,
  MoveDown,
  Camera,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { MaintenanceTask } from "@shared/schema";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const taskSchema = z.object({
  name: z.string().min(1, "Task name is required"),
  frequency: z.enum(["morning", "evening", "weekly", "monthly"]),
  notes: z.string().optional().nullable(),
  weatherDependency: z.enum([
    "anytime",
    "rainy",
    "not_rainy",
    "temperature_above_5",
    "temperature_below_0"
  ]).default("anytime"),
  category: z.literal("Maintenance").default("Maintenance"),
});

type TaskFormValues = z.infer<typeof taskSchema>;

const AddEditTaskDialog = ({
  isOpen,
  onOpenChange,
  onSubmit,
  isPending,
  editTask = null,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: TaskFormValues) => void;
  isPending: boolean;
  editTask?: MaintenanceTask | null;
}) => {
  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: useMemo(() => ({
      name: editTask?.name || "",
      frequency: editTask?.frequency || "morning",
      notes: editTask?.notes || "",
      weatherDependency: editTask?.weatherDependency || "anytime",
      category: "Maintenance",
    }), [editTask]),
  });

  useEffect(() => {
    if (editTask) {
      form.reset({
        name: editTask.name,
        frequency: editTask.frequency,
        notes: editTask.notes || "",
        weatherDependency: editTask.weatherDependency,
        category: "Maintenance",
      });
    }
  }, [editTask, form]);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button className="flex items-center gap-2">
          {editTask ? (
            <Pencil className="h-4 w-4" />
          ) : (
            <>
              <Plus className="h-4 w-4" />
              Add Task
            </>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editTask ? "Edit Task" : "Add New Task"}</DialogTitle>
          <DialogDescription>
            {editTask ? "Modify the maintenance task." : "Create a new maintenance task for the site."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Task Name</FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      placeholder="Enter task name"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="frequency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Frequency</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select frequency" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="morning">Morning</SelectItem>
                      <SelectItem value="evening">Evening</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="weatherDependency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Weather Dependency</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select weather dependency" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="anytime">Anytime</SelectItem>
                      <SelectItem value="rainy">Only during rain</SelectItem>
                      <SelectItem value="not_rainy">Only when not raining</SelectItem>
                      <SelectItem value="temperature_above_5">Only above 5°C</SelectItem>
                      <SelectItem value="temperature_below_0">Only below 0°C</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Add any additional notes"
                      {...field}
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>{editTask ? 'Updating...' : 'Creating...'}</>
              ) : (
                <>{editTask ? 'Update Task' : 'Create Task'}</>
              )}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

interface ChecklistProps {
  statusFilter?: 'completed' | 'pending' | 'all';
}

export default function Checklist({ statusFilter = 'all' }: ChecklistProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [editingTask, setEditingTask] = useState<MaintenanceTask | null>(null);
  const [capturedImages, setCapturedImages] = useState<{[key: number]: File[]}>({});
  const isOwner = user?.role === "owner";

  const { data: allTasks, isLoading } = useQuery<MaintenanceTask[]>({
    queryKey: ["/api/tasks"],
  });

  // Filter tasks based on statusFilter prop
  const tasks = useMemo(() => {
    if (!allTasks) return [];
    
    const maintenanceTasks = allTasks.filter(task => task.category === "Maintenance");
    
    switch (statusFilter) {
      case 'completed':
        return maintenanceTasks.filter(task => task.completedAt !== null);
      case 'pending':
        return maintenanceTasks.filter(task => task.completedAt === null);
      case 'all':
      default:
        return maintenanceTasks;
    }
  }, [allTasks, statusFilter]);

  const createTaskMutation = useMutation({
    mutationFn: async (values: TaskFormValues) => {
      const response = await apiRequest("POST", "/api/tasks", values);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to create task");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setIsAddingTask(false);
      toast({
        title: "Success",
        description: "Task created successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create task",
        variant: "destructive",
      });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async (values: TaskFormValues & { id: number }) => {
      const { id, ...updateData } = values;
      const response = await apiRequest("PATCH", `/api/tasks/${id}`, updateData);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to update task");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setEditingTask(null);
      toast({
        title: "Success",
        description: "Task updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update task",
        variant: "destructive",
      });
    },
  });

  const reorderTaskMutation = useMutation({
    mutationFn: async ({ taskId, newOrder }: { taskId: number; newOrder: number }) => {
      const response = await apiRequest("PATCH", `/api/tasks/${taskId}/order`, { order: newOrder });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to reorder task");
      }
      const data = await response.json();
      return data.task;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/tasks/${id}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to delete task");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({
        title: "Success",
        description: "Task deleted successfully",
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

  const updateCompletionMutation = useMutation({
    mutationFn: async ({id, completed}: {id: number, completed: boolean}) => {
      const endpoint = completed ? `/api/tasks/${id}/complete` : `/api/tasks/${id}/uncomplete`;
      const response = await apiRequest("POST", endpoint);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to update task completion");
      }
      const data = await response.json();
      return data.task;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update task completion",
        variant: "destructive",
      });
    }
  });

  const onSubmit = (values: TaskFormValues) => {
    if (editingTask) {
      updateTaskMutation.mutate({ ...values, id: editingTask.id });
    } else {
      createTaskMutation.mutate(values);
    }
  };

  const moveTask = async (task: MaintenanceTask, direction: 'up' | 'down') => {
    const frequencyTasks = tasksByFrequency[task.frequency] || [];
    const currentIndex = frequencyTasks.findIndex(t => t.id === task.id);
    const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;

    if (newIndex >= 0 && newIndex < frequencyTasks.length) {
      const targetTask = frequencyTasks[newIndex];

      try {
        // Update current task's order
        await reorderTaskMutation.mutateAsync({ 
          taskId: task.id, 
          newOrder: targetTask.order 
        });

        // Update target task's order
        await reorderTaskMutation.mutateAsync({ 
          taskId: targetTask.id, 
          newOrder: task.order 
        });
      } catch (error) {
        // Error handling is already done in the mutation
      }
    }
  };

  const tasksByFrequency = useMemo(() => {
    if (!tasks) return {};
    // Sort tasks by order within each frequency group
    return tasks.reduce((acc: Record<string, MaintenanceTask[]>, task) => {
      if (!acc[task.frequency]) {
        acc[task.frequency] = [];
      }
      acc[task.frequency].push(task);
      acc[task.frequency].sort((a, b) => a.order - b.order);
      return acc;
    }, {});
  }, [tasks]);

  const calculateProgress = (tasks: MaintenanceTask[]) => {
    if (!tasks?.length) return 0;
    const completed = tasks.filter(t => t.completedAt).length;
    return Math.round((completed / tasks.length) * 100);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!tasks?.length) {
    return (
      <div className="flex flex-col items-center gap-4 py-8">
        <div className="text-center text-muted-foreground">
          No maintenance tasks found.
        </div>
        {isOwner && (
          <AddEditTaskDialog
            isOpen={isAddingTask}
            onOpenChange={setIsAddingTask}
            onSubmit={onSubmit}
            isPending={createTaskMutation.isPending}
          />
        )}
      </div>
    );
  }

  const frequencies = ["morning", "evening", "weekly", "monthly"];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Site Maintenance</h2>
        {isOwner && (
          <AddEditTaskDialog
            isOpen={isAddingTask || !!editingTask}
            onOpenChange={(open) => {
              if (!open) {
                setIsAddingTask(false);
                setEditingTask(null);
              } else {
                setIsAddingTask(true);
              }
            }}
            onSubmit={onSubmit}
            isPending={createTaskMutation.isPending || updateTaskMutation.isPending}
            editTask={editingTask}
          />
        )}
      </div>

      <div className="space-y-4">
        {frequencies.map((frequency) => {
          const frequencyTasks = tasksByFrequency[frequency] || [];
          if (!frequencyTasks.length) return null;

          return (
            <Accordion type="single" collapsible key={frequency}>
              <AccordionItem value={frequency} className="border rounded-lg">
                <AccordionTrigger className="px-4">
                  <div className="flex items-center justify-between w-full">
                    <span className="font-semibold capitalize">{frequency} Tasks</span>
                    {!isOwner && (
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-muted-foreground">
                          Progress: {calculateProgress(frequencyTasks)}%
                        </span>
                        <Progress
                          value={calculateProgress(frequencyTasks)}
                          className="w-24 h-2"
                        />
                      </div>
                    )}
                    {isOwner && (
                      <span className="text-sm text-muted-foreground">
                        {frequencyTasks.length} task{frequencyTasks.length !== 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4">
                  <div className="space-y-4">
                    {frequencyTasks.map((task, index) => (
                      <div
                        key={task.id}
                        className="p-4 rounded-lg border"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-3">
                            {!isOwner && (
                              <>
                                <Checkbox
                                  checked={!!task.completedAt}
                                  onCheckedChange={(checked) => {
                                    updateCompletionMutation.mutate({
                                      id: task.id,
                                      completed: checked,
                                    });
                                  }}
                                  disabled={updateCompletionMutation.isPending}
                                  data-testid={`checkbox-task-${task.id}`}
                                />
                                <CameraCapture
                                  onCapture={(file) => {
                                    setCapturedImages(prev => ({
                                      ...prev,
                                      [task.id]: [...(prev[task.id] || []), file]
                                    }));
                                    toast({
                                      title: "Photo captured!",
                                      description: "Added photo to maintenance report",
                                    });
                                  }}
                                  className="h-8 w-8 p-1"
                                  data-testid={`button-camera-task-${task.id}`}
                                >
                                  <Camera className="w-4 h-4" />
                                </CameraCapture>
                              </>
                            )}
                            <div>
                              <div className="font-medium">{task.name}</div>
                              {task.notes && (
                                <p className="text-sm text-muted-foreground mt-1">
                                  {task.notes}
                                </p>
                              )}
                              {!isOwner && task.completedAt && (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
                                  <Clock className="h-4 w-4" />
                                  <span>
                                    Completed: {format(new Date(task.completedAt), "PPp")}
                                  </span>
                                  <User className="h-4 w-4 ml-2" />
                                  <span>By: {task.completedBy}</span>
                                </div>
                              )}
                              {task.weatherDependency !== "anytime" && (
                                <div className="mt-2">
                                  {task.weatherDependency === "rainy" && (
                                    <div className="flex items-center text-blue-500 text-sm">
                                      <CloudRain className="h-4 w-4 mr-1" />
                                      <span>Only during rain</span>
                                    </div>
                                  )}
                                  {task.weatherDependency === "not_rainy" && (
                                    <div className="flex items-center text-yellow-500 text-sm">
                                      <Sun className="h-4 w-4 mr-1" />
                                      <span>Only when not raining</span>
                                    </div>
                                  )}
                                  {task.weatherDependency === "temperature_above_5" && (
                                    <div className="flex items-center text-orange-500 text-sm">
                                      <Thermometer className="h-4 w-4 mr-1" />
                                      <span>Only when temperature is above 5°C</span>
                                    </div>
                                  )}
                                  {task.weatherDependency === "temperature_below_0" && (
                                    <div className="flex items-center text-blue-500 text-sm">
                                      <Thermometer className="h-4 w-4 mr-1" />
                                      <span>Only when temperature is below 0°C</span>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                          {isOwner && (
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => moveTask(task, 'up')}
                                disabled={index === 0}
                              >
                                <MoveUp className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => moveTask(task, 'down')}
                                disabled={index === frequencyTasks.length - 1}
                              >
                                <MoveDown className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setEditingTask(task)}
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
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          );
        })}
      </div>
    </div>
  );
}