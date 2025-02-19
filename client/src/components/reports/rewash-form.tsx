import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertReportSchema, type InsertReport, type RewashReportContent, type CarwashCode } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { format } from "date-fns";
import { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Loader2 } from "lucide-react";

const validationSchema = insertReportSchema.extend({
  content: z.object({
    carwashType: z.string({ required_error: "Please select a carwash type" }),
    problemType: z.string({ required_error: "Please select the type of problem" }),
    problemDescription: z.string().min(1, "Please describe the problem"),
    carwashPurchased: z.string({ required_error: "Please select the carwash package purchased" }),
    purchaseDate: z.string({ required_error: "Please select the purchase date" }),
    receiptValidated: z.string({ required_error: "Please indicate if receipt was validated" }),
    customerName: z.string().min(1, "Customer name is required"),
    customerContact: z.string().min(1, "Customer contact information is required"),
    carwashCodeNeeded: z.boolean(),
    carwashCode: z.string().optional(),
    carwashCodeType: z.string().optional(),
    reportedBy: z.string(),
    reportDate: z.string(),
    reportTime: z.string(),
  }),
});

export default function RewashForm() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: codes } = useQuery<CarwashCode[]>({ queryKey: ["/api/codes"] });

  const currentDate = format(new Date(), "yyyy-MM-dd");
  const currentTime = format(new Date(), "HH:mm");

  const form = useForm<InsertReport>({
    resolver: zodResolver(validationSchema),
    defaultValues: {
      type: "rewash",
      userId: user?.id,
      dateTime: new Date().toISOString(),
      content: {
        carwashType: "TouchLess",
        problemType: "Car did not come clean",
        problemDescription: "",
        carwashPurchased: "Ultimate Carwash",
        purchaseDate: currentDate,
        receiptValidated: "Not Applicable",
        customerName: "",
        customerContact: "",
        carwashCodeNeeded: false,
        carwashCode: undefined,
        carwashCodeType: undefined,
        reportedBy: user?.username || "",
        reportDate: currentDate,
        reportTime: currentTime,
      } as RewashReportContent,
      images: [],
      status: "pending"
    }
  });

  const mutation = useMutation({
    mutationFn: async (data: InsertReport) => {
      if (!data.userId) {
        throw new Error("Please log in to submit reports");
      }

      const formData = new FormData();
      formData.append('type', data.type);
      formData.append('userId', String(data.userId));
      formData.append('content', JSON.stringify(data.content));
      formData.append('status', data.status);

      if (data.images?.length) {
        Array.from(data.images).forEach((file, index) => {
          formData.append(`images`, file);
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
      // Reset form but keep default values
      form.reset({
        type: "rewash",
        userId: user?.id,
        dateTime: new Date().toISOString(),
        content: {
          carwashType: "TouchLess",
          problemType: "Car did not come clean",
          problemDescription: "",
          carwashPurchased: "Ultimate Carwash",
          purchaseDate: currentDate,
          receiptValidated: "Not Applicable",
          customerName: "",
          customerContact: "",
          carwashCodeNeeded: false,
          carwashCode: undefined,
          carwashCodeType: undefined,
          reportedBy: user?.username || "",
          reportDate: currentDate,
          reportTime: currentTime,
        } as RewashReportContent,
        images: [],
        status: "pending"
      });
    },
    onError: (error: Error) => {
      console.error('Form validation errors:', form.formState.errors);

      toast({
        title: "Error",
        description: error.message || "Please check all required fields",
        variant: "destructive",
      });
    },
  });

  const getAvailableCodes = (type: string) => {
    return (codes?.filter(code => 
      code.status === "active" && 
      code.type === type.toLowerCase().split(' ')[0]
    ) || [])
    .sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime());
  };

  const handleImagePreview = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    form.setValue('images', Array.from(files));
  };

  // Show all form errors in a list at the top
  const formErrors = Object.entries(form.formState.errors).map(([key, error]) => {
    if (key === 'content') {
      return Object.entries(error).map(([contentKey, contentError]) => (
        <li key={`content.${contentKey}`}>{contentError?.message}</li>
      ));
    }
    return <li key={key}>{error.message}</li>;
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-6">
        {formErrors.length > 0 && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <ul className="list-disc pl-4">
                {formErrors}
              </ul>
            </AlertDescription>
          </Alert>
        )}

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
              <FormDescription className="italic">
                Indicate where carwash missed washing or what went wrong
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
        </div>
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="content.customerName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Customer Name</FormLabel>
                <FormControl>
                  <Input {...field} required />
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
                  <Input {...field} required />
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
              <FormControl>
                <RadioGroup
                  onValueChange={(value) => field.onChange(value === "Yes")}
                  defaultValue={field.value ? "Yes" : "No"}
                  className="flex space-x-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Yes" id="code-yes" />
                    <label htmlFor="code-yes">Yes</label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="No" id="code-no" />
                    <label htmlFor="code-no">No</label>
                  </div>
                </RadioGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {form.watch("content.carwashCodeNeeded") && (
          <>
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
            {form.watch("content.carwashCodeType") && (
              <FormField
                control={form.control}
                name="content.carwashCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Select Code</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a code" />
                      </SelectTrigger>
                      <SelectContent>
                        {getAvailableCodes(form.watch("content.carwashCodeType")).map(code => (
                          <SelectItem key={code.id} value={code.code}>
                            {code.code} (Expires: {format(new Date(code.expiresAt), "dd/MM/yy")})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </>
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
                Take pictures of areas that are not clean. 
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