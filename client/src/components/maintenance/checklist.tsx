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

export default function Checklist() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tasks } = useQuery({
    queryKey: ["/api/tasks"],
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, completed }: { id: number; completed: boolean }) => {
      const res = await apiRequest("PATCH", `/api/tasks/${id}/completed`, {
        completed,
      });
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

  return (
    <div className="space-y-6">
      <Accordion type="single" collapsible>
        {["daily", "weekly", "monthly"].map((frequency) => (
          <AccordionItem key={frequency} value={frequency}>
            <AccordionTrigger className="capitalize">
              {frequency} Tasks
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-2">
                {tasksByFrequency?.[frequency]?.map((task: any) => (
                  <div key={task.id} className="flex items-center space-x-2">
                    <Checkbox
                      checked={task.completed}
                      onCheckedChange={(checked) =>
                        updateMutation.mutate({
                          id: task.id,
                          completed: !!checked,
                        })
                      }
                    />
                    <span className="flex-1">{task.name}</span>
                    {task.weatherDependency !== "anytime" && (
                      <span className="text-sm text-muted-foreground">
                        ({task.weatherDependency})
                      </span>
                    )}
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
