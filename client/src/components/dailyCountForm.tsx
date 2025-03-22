import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";

type DailyCountFormValues = {
  countDate: string;
  countTime: string;
  floatEndDollars: number;
  floatEndTwoDollars: number;
  atmAmount: number;
};

export function DailyCountForm() {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  const now = new Date();
  const { register, handleSubmit, reset } = useForm<DailyCountFormValues>({
    defaultValues: {
      countDate: now.toISOString().split("T")[0],
      countTime: now.toTimeString().split(" ")[0].slice(0, 5),
      floatEndDollars: 0,
      floatEndTwoDollars: 0,
      atmAmount: 0,
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: DailyCountFormValues) => {
      const response = await apiRequest("POST", "/api/daily-counts", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Daily count has been recorded.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/daily-counts"] });
      reset();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit daily count",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: DailyCountFormValues) => {
    mutation.mutate(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 max-w-xl">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="countDate">Date of Count</Label>
          <Input 
            type="date" 
            id="countDate" 
            {...register("countDate", { required: true })} 
          />
        </div>
        <div>
          <Label htmlFor="countTime">Time of Count</Label>
          <Input 
            type="time" 
            id="countTime" 
            {...register("countTime", { required: true })} 
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Change Machine</h3>
        <p className="text-sm text-muted-foreground mb-4">Enter Float End</p>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="floatEndDollars">Amount of $1.00</Label>
            <Input 
              type="number" 
              id="floatEndDollars" 
              step="0.01"
              {...register("floatEndDollars", { 
                required: true,
                valueAsNumber: true,
                min: 0
              })} 
            />
          </div>
          <div>
            <Label htmlFor="floatEndTwoDollars">Amount of $2.00</Label>
            <Input 
              type="number" 
              id="floatEndTwoDollars" 
              step="0.01"
              {...register("floatEndTwoDollars", { 
                required: true,
                valueAsNumber: true,
                min: 0
              })} 
            />
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">ATM</h3>
        <p className="text-sm text-muted-foreground mb-4">CST1 Amount Remaining</p>
        <Input 
          type="number" 
          id="atmAmount" 
          step="0.01"
          {...register("atmAmount", { 
            required: true,
            valueAsNumber: true,
            min: 0
          })} 
        />
      </div>

      <Button type="submit" disabled={mutation.isPending} className="w-full">
        {mutation.isPending ? "Submitting..." : "Submit Daily Count"}
      </Button>
    </form>
  );
}
