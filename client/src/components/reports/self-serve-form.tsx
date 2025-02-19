import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertReportSchema, type InsertReport, type CarwashCode } from "@shared/schema";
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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { format } from "date-fns";
import { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import { Checkbox } from "@/components/ui/checkbox";

export default function SelfServeForm() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { data: codes } = useQuery<CarwashCode[]>({ queryKey: ["/api/codes"] });

  const currentDate = format(new Date(), "yyyy-MM-dd");
  const currentTime = format(new Date(), "HH:mm");

  const form = useForm<z.infer<typeof insertReportSchema>>({
    resolver: zodResolver(insertReportSchema),
    defaultValues: {
      type: "self-serve",
      userId: user?.id,
      content: {
        type: "self-serve",
        serviceType: "self-serve",
        stallNumber: "",
        stallNumbers: [],
        description: "",
        shutdown: false,
        moneyLost: false,
        customerName: "",
        customerContact: "",
        moneyAmount: undefined,
        carwashCodeNeeded: false,
        carwashCode: undefined,
        carwashCodeType: undefined,
        reportedBy: user?.username || "",
        reportDate: currentDate,
        reportTime: currentTime,
      },
      images: [],
      status: "pending",
      dateTime: new Date().toISOString(),
    },
  });

  const getStallOptions = (serviceType: string) => {
    switch (serviceType) {
      case "self-serve":
      case "vacuum":
        return Array.from({ length: 5 }, (_, i) => i + 1);
      case "electric-charger":
        return Array.from({ length: 2 }, (_, i) => i + 1);
      default:
        return [];
    }
  };

  const getAvailableCodes = (type: string) => {
    return (
      codes?.filter(
        (code) => code.status === "active" && code.type === type.toLowerCase().split(" ")[0]
      ) || []
    ).sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime());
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
      queryClient.invalidateQueries({ queryKey: ["/api/codes"] });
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

  const serviceType = form.watch("content.serviceType");
  const moneyLost = form.watch("content.moneyLost");
  const carwashCodeNeeded = form.watch("content.carwashCodeNeeded");

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => mutation.mutate(data))}
        className="space-y-6 max-w-2xl mx-auto"
      >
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
          name="content.serviceType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Service Type</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <SelectTrigger>
                  <SelectValue placeholder="Select service type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="self-serve">Self-Serve</SelectItem>
                  <SelectItem value="vacuum">Vacuum</SelectItem>
                  <SelectItem value="electric-charger">Electric Charger</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content.stallNumbers"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Stall Numbers (Select all that apply)</FormLabel>
              <div className="grid grid-cols-3 gap-4">
                {getStallOptions(serviceType).map((num) => (
                  <div key={num} className="flex items-center space-x-2">
                    <Checkbox
                      id={`stall-${num}`}
                      checked={field.value?.includes(num.toString())}
                      onCheckedChange={(checked) => {
                        const currentValue = field.value || [];
                        const numStr = num.toString();
                        const newValue = checked
                          ? [...currentValue, numStr]
                          : currentValue.filter((v) => v !== numStr);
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

        <FormField
          control={form.control}
          name="content.description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Describe the Problem</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Describe what went wrong"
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
          name="content.shutdown"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Stall Shutdown?</FormLabel>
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

        {(serviceType === "vacuum" || serviceType === "self-serve") && (
          <FormField
            control={form.control}
            name="content.moneyLost"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Did Customer Lose any Money?</FormLabel>
                <FormControl>
                  <RadioGroup
                    onValueChange={(value) => field.onChange(value === "true")}
                    defaultValue={field.value ? "true" : "false"}
                    className="flex space-x-4"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="true" id="money-yes" />
                      <label htmlFor="money-yes">Yes</label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="false" id="money-no" />
                      <label htmlFor="money-no">No</label>
                    </div>
                  </RadioGroup>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {moneyLost && serviceType !== "electric-charger" && (
          <div className="space-y-4">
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
                    <Input {...field} required placeholder="Phone number or email" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="content.moneyAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Amount $ Refunded to Customer</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <span className="absolute left-3 top-2">$</span>
                      <Input
                        {...field}
                        type="number"
                        required
                        className="pl-7"
                        step="0.01"
                        min="0"
                        onChange={(e) => field.onChange(parseFloat(e.target.value))}
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        {serviceType === "self-serve" && moneyLost === false && (
          <FormField
            control={form.control}
            name="content.carwashCodeNeeded"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Carwash Code Needed?</FormLabel>
                <FormControl>
                  <RadioGroup
                    onValueChange={(value) => field.onChange(value === "true")}
                    defaultValue={field.value ? "true" : "false"}
                    className="flex space-x-4"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="true" id="code-yes" />
                      <label htmlFor="code-yes">Yes</label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="false" id="code-no" />
                      <label htmlFor="code-no">No</label>
                    </div>
                  </RadioGroup>
                </FormControl>
                <FormDescription className="italic">
                  If money provided – NO carwash code to be provided
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {carwashCodeNeeded && !moneyLost && (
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
                        {getAvailableCodes(form.watch("content.carwashCodeType")).map((code) => (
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
                Provide pictures of dirty car or issue.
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