import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

type CustomerFeedbackFormValues = {
  feedback: string;
  customerName?: string;
  customerContact?: string;
};

export function CustomerFeedbackForm() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm<CustomerFeedbackFormValues>();

  const mutation = useMutation({
    mutationFn: async (data: CustomerFeedbackFormValues) => {
      const response = await apiRequest("POST", "/api/customer-feedback", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Customer feedback has been recorded.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/customer-feedback"] });
      reset();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit feedback",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: CustomerFeedbackFormValues) => {
    mutation.mutate(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 max-w-xl">
      <div>
        <Label htmlFor="feedback">Customer Complaints or Suggestions</Label>
        <Textarea 
          id="feedback" 
          className="min-h-[100px]"
          {...register("feedback", { required: true })} 
          placeholder="Enter customer feedback here..."
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="customerName">
            Customer Name
            <span className="text-sm text-muted-foreground ml-2">(Optional)</span>
          </Label>
          <Input 
            type="text" 
            id="customerName" 
            {...register("customerName")} 
            placeholder="Enter customer name"
          />
        </div>
        <div>
          <Label htmlFor="customerContact">
            Customer Contact
            <span className="text-sm text-muted-foreground ml-2">(Optional)</span>
          </Label>
          <Input 
            type="text" 
            id="customerContact" 
            {...register("customerContact")} 
            placeholder="Phone or email"
          />
        </div>
      </div>

      <Button type="submit" disabled={mutation.isPending} className="w-full">
        {mutation.isPending ? "Submitting..." : "Submit Feedback"}
      </Button>
    </form>
  );
}
