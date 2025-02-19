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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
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
import { Checkbox } from "@/components/ui/checkbox";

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
        stallNumbers: [],
        description: "",
        priority: "medium",
        shutdown: false,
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

  const getStallOptions = (itemType: string) => {
    switch (itemType) {
      case "self-serve":
        return Array.from({ length: 5 }, (_, i) => i + 1);
      case "vacuum":
        return Array.from({ length: 5 }, (_, i) => i + 1);
      case "electric-charger":
        return Array.from({ length: 2 }, (_, i) => i + 1);
      default:
        return [];
    }
  };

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
        description: "Report has been sent",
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

  const itemType = form.watch("content.itemType");
  const shutdown = form.watch("content.shutdown");

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-6 max-w-2xl mx-auto">
        <FormField
          control={form.control}
          name="content.reportDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Date of Problem</FormLabel>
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
              <FormLabel>Time of Problem</FormLabel>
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
                  <SelectItem value="touchless">Touchless</SelectItem>
                  <SelectItem value="feather-touch">Feather-Touch</SelectItem>
                  <SelectItem value="self-serve">Self Serve</SelectItem>
                  <SelectItem value="vacuum">Vacuum</SelectItem>
                  <SelectItem value="equipment">Equipment Room</SelectItem>
                  <SelectItem value="vending">Vending Machine</SelectItem>
                  <SelectItem value="electric-charger">Electric Charger</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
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
                Please provide specific details about the issue, when it started, and any relevant observations
              </FormDescription>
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
                  <SelectItem value="high">High – Needs to be repaired now</SelectItem>
                  <SelectItem value="medium">Medium – Needs attention soon</SelectItem>
                  <SelectItem value="low">Low – Can be scheduled later</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {itemType !== "equipment" && (
          <FormField
            control={form.control}
            name="content.shutdown"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {itemType === "vending" ? "Vending Machine Shutdown?" : "Stall Shutdown?"}
                </FormLabel>
                <FormControl>
                  <RadioGroup
                    onValueChange={(value) => field.onChange(value === "true")}
                    defaultValue={field.value ? "true" : "false"}
                    className="flex space-x-4"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="true" id="shutdown-yes" />
                      <label htmlFor="shutdown-yes">Yes</label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="false" id="shutdown-no" />
                      <label htmlFor="shutdown-no">No</label>
                    </div>
                  </RadioGroup>
                </FormControl>
                {field.value === true && (
                  <FormDescription className="text-yellow-600 dark:text-yellow-500 font-medium mt-2">
                    Put pylons in place so it can't be used by next customer
                  </FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {(itemType === "self-serve" || itemType === "vacuum" || itemType === "electric-charger") && (
          <FormField
            control={form.control}
            name="content.stallNumbers"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Stall Numbers (Select all that apply)</FormLabel>
                <div className="grid grid-cols-3 gap-4">
                  {getStallOptions(itemType).map((num) => (
                    <div key={num} className="flex items-center space-x-2">
                      <Checkbox
                        id={`stall-${num}`}
                        checked={field.value?.includes(num.toString())}
                        onCheckedChange={(checked) => {
                          const currentValue = field.value || [];
                          const numStr = num.toString();
                          const newValue = checked
                            ? [...currentValue, numStr]
                            : currentValue.filter(v => v !== numStr);
                          field.onChange(newValue);
                        }}
                      />
                      <label
                        htmlFor={`stall-${num}`}
                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                      >
                        Stall {num}
                      </label>
                    </div>
                  ))}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <FormField
          control={form.control}
          name="images"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Picture of Issue</FormLabel>
              <FormControl>
                <Input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImagePreview}
                />
              </FormControl>
              <FormDescription className="italic">
                Provide pictures of issue.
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
            "Submit Report"
          )}
        </Button>
      </form>
    </Form>
  );
}