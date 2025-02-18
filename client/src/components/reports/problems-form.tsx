import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertReportSchema } from "@shared/schema";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function ProblemsForm() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const form = useForm({
    resolver: zodResolver(insertReportSchema),
    defaultValues: {
      type: "problems",
      content: {
        carwash: "",
        description: "",
        shutdown: false,
        fullCarwash: false,
        customerName: "",
        customerPhone: "",
        customerEmail: "",
        needsCode: false,
        codeType: ""
      }
    }
  });

  const mutation = useMutation({
    mutationFn: async (data) => {
      const res = await apiRequest("POST", "/api/reports", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
      toast({
        title: "Success",
        description: "Report has been submitted",
      });
      form.reset();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((data: any) => mutation.mutate(data))} className="space-y-6">
        <FormField
          control={form.control}
          name="content.carwash"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Which Automatic Carwash?</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <SelectTrigger>
                  <SelectValue placeholder="Select carwash" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="touchless">TouchLess</SelectItem>
                  <SelectItem value="feather-touch">Feather-Touch</SelectItem>
                </SelectContent>
              </Select>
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
                  placeholder="Describe what went wrong"
                  {...field}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.shutdown"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Carwash Shutdown?</FormLabel>
              <FormControl>
                <RadioGroup
                  onValueChange={(value) => field.onChange(value === "true")}
                  defaultValue={field.value ? "true" : "false"}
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
            </FormItem>
          )}
        />

        <Button type="submit" disabled={mutation.isPending}>
          Submit Report
        </Button>
      </form>
    </Form>
  );
}