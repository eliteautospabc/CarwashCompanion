import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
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
  Info,
  CloudRain,
  Sun,
  Thermometer,
  Clock,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
  category: z.enum(["Maintenance", "Re-Wash", "Self-Serve/Vacuum", "Repairs"]),
  frequency: z.enum(["morning", "evening", "weekly", "monthly"]),
  notes: z.string().optional(),
  weatherDependency: z.enum(["anytime", "rainy", "not_rainy", "temperature_above_5"]).optional(),
});

export default function Checklist() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAddingTask, setIsAddingTask] = useState(false);
  const isOwner = user?.role === "owner";

  const form = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      name: "",
      category: "Maintenance",
      frequency: "morning",
      notes: "",
      weatherDependency: "anytime",
    },
  });

  const { data: tasks, isLoading } = useQuery<MaintenanceTask[]>({
    queryKey: ["/api/tasks"],
  });

  const createTaskMutation = useMutation({
    mutationFn: async (values: z.infer<typeof taskSchema>) => {
      const response = await apiRequest("POST", "/api/tasks", values);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setIsAddingTask(false);
      form.reset();
      toast({
        title: "Success",
        description: "Task created successfully",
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

  const onSubmit = (values: z.infer<typeof taskSchema>) => {
    createTaskMutation.mutate(values);
  };

  const AddTaskDialog = () => (
    <Dialog open={isAddingTask} onOpenChange={setIsAddingTask}>
      <DialogTrigger asChild>
        <Button className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Add Task
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Task</DialogTitle>
          <DialogDescription>
            Create a new maintenance task for the site.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Task Name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Maintenance">Maintenance</SelectItem>
                      <SelectItem value="Re-Wash">Re-Wash</SelectItem>
                      <SelectItem value="Self-Serve/Vacuum">Self-Serve/Vacuum</SelectItem>
                      <SelectItem value="Repairs">Repairs</SelectItem>
                    </SelectContent>
                  </Select>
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
                    defaultValue={field.value}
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
                    defaultValue={field.value}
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
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" disabled={createTaskMutation.isPending}>
              {createTaskMutation.isPending ? (
                <>Creating...</>
              ) : (
                <>Create Task</>
              )}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );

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
      <div className="text-center text-muted-foreground">
        No maintenance tasks found.
      </div>
    );
  }

  // Group tasks by category first
  const tasksByCategory = tasks.reduce((acc: Record<string, MaintenanceTask[]>, task) => {
    if (!acc[task.category]) {
      acc[task.category] = [];
    }
    acc[task.category].push(task);
    return acc;
  }, {});

  const categories = ["Maintenance", "Re-Wash", "Self-Serve/Vacuum", "Repairs"];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Site Maintenance</h2>
        {isOwner && <AddTaskDialog />}
      </div>

      <div className="space-y-4">
        {categories.map((category) => {
          const categoryTasks = tasksByCategory[category] || [];
          if (!categoryTasks.length) return null;

          return (
            <Accordion type="single" collapsible key={category}>
              <AccordionItem value={category} className="border rounded-lg">
                <AccordionTrigger className="px-4">
                  <div className="flex items-center justify-between w-full">
                    <span className="font-semibold">{category}</span>
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-muted-foreground">
                        Progress: {calculateProgress(categoryTasks)}%
                      </span>
                      <Progress
                        value={calculateProgress(categoryTasks)}
                        className="w-24 h-2"
                      />
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4">
                  <div className="space-y-4">
                    {categoryTasks.map((task) => (
                      <div
                        key={task.id}
                        className={cn(
                          "p-4 rounded-lg border",
                          task.isOverdue && "bg-red-50 border-red-200"
                        )}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-2">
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
                            <div>
                              <div className="font-medium">{task.name}</div>
                              {task.notes && (
                                <p className="text-sm text-muted-foreground mt-1">
                                  {task.notes}
                                </p>
                              )}
                              {task.completedAt && (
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
                                </div>
                              )}
                            </div>
                          </div>
                          {isOwner && (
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
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          );
        })}
      </div>
    </div>
  );
}