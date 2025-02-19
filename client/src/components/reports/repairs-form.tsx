import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertReportSchema, type InsertReport } from "@shared/schema";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { format } from "date-fns";
import { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Loader2 } from "lucide-react";
import { useLocation } from "wouter";

export default function RepairsForm() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const currentDate = format(new Date(), "yyyy-MM-dd");
  const currentTime = format(new Date(), "HH:mm");

  const form = useForm<z.infer<typeof insertReportSchema>>({
    resolver: zodResolver(insertReportSchema),
    defaultValues: {
      type: "repairs",
      userId: user?.id,
      content: {
        type: "repairs",
        itemType: "",
        stallNumber: "",
        description: "",
        priority: "medium",
        status: "reported",
        estimatedCost: undefined,
        reportedBy: user?.username || "",
        reportDate: currentDate,
        reportTime: currentTime,
      },
      images: [],
      status: "pending",
      dateTime: new Date().toISOString(),
    }
  });

  const mutation = useMutation({
    mutationFn: async (data: z.infer<typeof insertReportSchema>) => {
      if (!data.userId) {
        throw new Error("Please log in to submit reports");
      }

      const formData = new FormData();
      formData.append("type", data.type);
      formData.append("userId", String(data.userId));
      formData.append("status", data.status || "pending");
      formData.append("dateTime", new Date().toISOString());
      formData.append("content", JSON.stringify(data.content));

      if (data.images?.length) {
        Array.from(data.images).forEach((file) => {
          formData.append("images", file);
        });
      }

      const response = await apiRequest("POST", "/api/reports", formData);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to submit report");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
      toast({
        title: "Success",
        description: "Repair report has been submitted",
      });
      form.reset(form.formState.defaultValues);
      navigate("/reports");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleImagePreview = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    form.setValue("images", Array.from(files));
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-6 max-w-2xl mx-auto">
        <FormField
          control={form.control}
          name="content.reportDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Date of Report</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.reportTime"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Time of Report</FormLabel>
              <FormControl>
                <Input type="time" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.reportedBy"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Reported By</FormLabel>
              <FormControl>
                <Input {...field} disabled />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.itemType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Item to be Repaired</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <SelectTrigger>
                  <SelectValue placeholder="Select item" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="touchless">Touchless Carwash</SelectItem>
                  <SelectItem value="feather-touch">Feather-Touch Carwash</SelectItem>
                  <SelectItem value="self-serve">Self-Serve Bay</SelectItem>
                  <SelectItem value="vacuum">Vacuum</SelectItem>
                  <SelectItem value="equipment">Equipment Room</SelectItem>
                  <SelectItem value="vending">Vending Machine</SelectItem>
                  <SelectItem value="change">Change Machine</SelectItem>
                  <SelectItem value="atm">ATM</SelectItem>
                  <SelectItem value="charger">Electric Charger</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.stallNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Stall/Unit Number (if applicable)</FormLabel>
              <FormControl>
                <Input {...field} placeholder="e.g., Bay 1, Unit 3" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.priority"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Priority Level</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <SelectTrigger>
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High - Urgent Repair Needed</SelectItem>
                  <SelectItem value="medium">Medium - Needs Attention Soon</SelectItem>
                  <SelectItem value="low">Low - Can Be Scheduled Later</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Describe the Problem</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Provide detailed description of what needs to be repaired..."
                  className="min-h-[100px]"
                  {...field}
                />
              </FormControl>
              <FormDescription className="italic">
                Include specific details about the issue, when it started, and any relevant observations
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.estimatedCost"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Estimated Repair Cost (if known)</FormLabel>
              <FormControl>
                <div className="relative">
                  <span className="absolute left-3 top-2">$</span>
                  <Input
                    {...field}
                    type="number"
                    className="pl-7"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                  />
                </div>
              </FormControl>
              <FormDescription className="italic">
                Optional: Enter if you have an estimate of the repair cost
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="images"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Pictures of the Issue</FormLabel>
              <FormControl>
                <Input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImagePreview}
                />
              </FormControl>
              <FormDescription className="italic">
                Add photos of the damaged/broken item or area needing repair.
                Supported formats: JPG, PNG. Maximum file size: 5MB per image.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Submitting...
            </>
          ) : (
            "Submit Repair Report"
          )}
        </Button>
      </form>
    </Form>
  );
}