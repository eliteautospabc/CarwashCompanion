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

export default function RewashForm() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const currentDate = format(new Date(), "yyyy-MM-dd");
  const currentTime = format(new Date(), "HH:mm");

  const form = useForm<InsertReport>({
    resolver: zodResolver(insertReportSchema),
    defaultValues: {
      type: "rewash",
      userId: user?.id,
      content: {
        dateTime: `${currentDate}T${currentTime}`,
        reportedBy: user?.username,
        carwashType: undefined,
        problemType: undefined,
        problemDescription: "",
        carwashPurchased: undefined,
        purchaseDate: currentDate,
        receiptValidated: "Not Applicable",
        customerName: "",
        customerContact: "",
        carwashCodeNeeded: "No",
        carwashCode: undefined,
        carwashCodeType: undefined,
      }
    }
  });

  const mutation = useMutation({
    mutationFn: async (data: InsertReport) => {
      const formData = new FormData();
      formData.append('data', JSON.stringify({
        ...data,
        userId: user?.id
      }));

      // Handle image uploads
      if (data.images?.length) {
        Array.from(data.images).forEach((file, index) => {
          formData.append(`image${index}`, file);
        });
      }

      const res = await apiRequest("POST", "/api/reports", formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
      toast({
        title: "Success",
        description: "Report has been sent",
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
      <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="content.dateTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date and Time of Problem</FormLabel>
                <FormControl>
                  <Input type="datetime-local" {...field} />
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
        </div>

        <FormField
          control={form.control}
          name="content.carwashType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Which Automatic Carwash?</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <SelectTrigger>
                  <SelectValue placeholder="Select carwash type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TouchLess">TouchLess</SelectItem>
                  <SelectItem value="Feather-Touch">Feather-Touch</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.problemType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Select the Problem</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <SelectTrigger>
                  <SelectValue placeholder="Select problem type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Car did not come clean">Car did not come clean</SelectItem>
                  <SelectItem value="Malfunction in carwash">Malfunction in carwash</SelectItem>
                  <SelectItem value="Previous carwash issue">Previous carwash issue</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.problemDescription"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Describe the Problem</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Indicate where carwash missed washing or what went wrong"
                  className="min-h-[100px]"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.carwashPurchased"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Carwash Purchased</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <SelectTrigger>
                  <SelectValue placeholder="Select carwash type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Ultimate Carwash">Ultimate Carwash</SelectItem>
                  <SelectItem value="Deluxe Carwash">Deluxe Carwash</SelectItem>
                  <SelectItem value="Basic Carwash">Basic Carwash</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="content.purchaseDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date of Carwash Purchase</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="content.receiptValidated"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Receipt Validated?</FormLabel>
                <FormControl>
                  <RadioGroup
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    className="flex space-x-4"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Yes" id="receipt-yes" />
                      <label htmlFor="receipt-yes">Yes</label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="No" id="receipt-no" />
                      <label htmlFor="receipt-no">No</label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Not Applicable" id="receipt-na" />
                      <label htmlFor="receipt-na">Not Applicable</label>
                    </div>
                  </RadioGroup>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="content.customerName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Customer Name</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="content.customerContact"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Customer Contact Information</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormDescription className="italic">
                  Input customer's phone number or email address
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="content.carwashCodeNeeded"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Carwash Code Needed?</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <SelectTrigger>
                  <SelectValue placeholder="Select yes or no" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Yes">Yes</SelectItem>
                  <SelectItem value="No">No</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {form.watch("content.carwashCodeNeeded") === "Yes" && (
          <FormField
            control={form.control}
            name="content.carwashCodeType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Select Carwash Code Type</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select code type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Ultimate Carwash Code">Ultimate Carwash Code</SelectItem>
                    <SelectItem value="Deluxe Carwash Code">Deluxe Carwash Code</SelectItem>
                    <SelectItem value="Basic Carwash Code">Basic Carwash Code</SelectItem>
                  </SelectContent>
                </Select>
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
                  onChange={(e) => field.onChange(e.target.files)}
                />
              </FormControl>
              <FormDescription className="italic">
                Take pictures of areas that are not clean
              </FormDescription>
              <FormMessage />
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