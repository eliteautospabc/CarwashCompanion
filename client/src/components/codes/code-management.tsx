import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { type CarwashCode } from "@shared/schema";
import { PlusCircle, Trash2, AlertCircle } from "lucide-react";
import { useState } from "react";

export default function CodeManagement() {
  const { toast } = useToast();
  const { data: codes } = useQuery<CarwashCode[]>({ 
    queryKey: ["/api/codes"],
  });
  const [previewCodes, setPreviewCodes] = useState<string[]>([]);
  const [inputError, setInputError] = useState<string>("");

  const createCodeMutation = useMutation({
    mutationFn: async (data: { codes: string[], type: string, expiresAt: string }) => {
      const res = await apiRequest("POST", "/api/codes", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/codes"] });
      toast({
        title: "Success",
        description: "Codes have been added successfully",
      });
      setPreviewCodes([]);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const archiveCodeMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("POST", `/api/codes/${id}/archive`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/codes"] });
      toast({
        title: "Success",
        description: "Code has been deleted",
      });
    },
  });

  const activeCodes = codes?.filter(code => code.status === "active") || [];
  const usedCodes = codes?.filter(code => code.status === "used") || [];

  const validateAndPreviewCodes = (input: string) => {
    const codes = input.split("\n")
      .map(code => code.trim())
      .filter(code => code.length > 0);

    // Validate each code
    const invalidCodes = codes.filter(code => !/^\d{5}$/.test(code));
    if (invalidCodes.length > 0) {
      setInputError(`Invalid codes found: ${invalidCodes.join(", ")}. All codes must be exactly 5 digits.`);
      setPreviewCodes([]);
      return false;
    }

    // Check for duplicates
    const uniqueCodes = new Set(codes);
    if (uniqueCodes.size !== codes.length) {
      setInputError("Duplicate codes found. Each code must be unique.");
      setPreviewCodes([]);
      return false;
    }

    // Check maximum limit
    if (codes.length > 20) {
      setInputError("Maximum 20 codes allowed per section.");
      setPreviewCodes([]);
      return false;
    }

    setInputError("");
    setPreviewCodes(codes);
    return true;
  };

  const handleBulkAdd = async (type: string, event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const codesInput = formData.get("codes")?.toString() || "";
    const expiresAt = formData.get("expiresAt")?.toString() || "";

    if (!validateAndPreviewCodes(codesInput)) {
      return;
    }

    if (!expiresAt) {
      setInputError("Please enter an expiry date");
      return;
    }

    createCodeMutation.mutate({ 
      codes: previewCodes,
      type,
      expiresAt
    });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Owner Code Database</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {[
          { id: "ultimate", label: "Ultimate Carwash Code" },
          { id: "deluxe", label: "Deluxe Carwash Code" },
          { id: "basic", label: "Basic Carwash Code" }
        ].map(type => (
          <Card key={type.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{type.label}</CardTitle>
              <Dialog>
                <DialogTrigger asChild>
                  <Button>
                    <PlusCircle className="w-4 h-4 mr-2" />
                    Add Codes
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New {type.label}s</DialogTitle>
                    <DialogDescription>
                      Enter up to 20 five-digit codes, one per line. All codes will share the same expiry date.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={(e) => handleBulkAdd(type.id, e)} className="space-y-4">
                    <div>
                      <Label htmlFor={`${type.id}-codes`}>Enter Codes</Label>
                      <Textarea
                        id={`${type.id}-codes`}
                        name="codes"
                        className="font-mono"
                        required
                        placeholder="11111&#10;11112&#10;11113"
                        rows={5}
                        onChange={(e) => validateAndPreviewCodes(e.target.value)}
                      />
                      {inputError && (
                        <Alert variant="destructive" className="mt-2">
                          <AlertCircle className="h-4 w-4" />
                          <AlertDescription>{inputError}</AlertDescription>
                        </Alert>
                      )}
                      {previewCodes.length > 0 && (
                        <div className="mt-2">
                          <p className="text-sm text-muted-foreground">
                            Valid codes to be added: {previewCodes.length}
                          </p>
                        </div>
                      )}
                    </div>
                    <div>
                      <Label htmlFor={`${type.id}-expiry`}>Expiry Date</Label>
                      <Input
                        id={`${type.id}-expiry`}
                        name="expiresAt"
                        type="date"
                        required
                      />
                    </div>
                    <Button 
                      type="submit" 
                      className="w-full" 
                      disabled={createCodeMutation.isPending || previewCodes.length === 0}
                    >
                      {createCodeMutation.isPending ? "Adding..." : "Add Codes"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Active Codes */}
                <div>
                  <h3 className="font-semibold mb-2">Active Codes</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Code</TableHead>
                        <TableHead>Expiry</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeCodes
                        .filter(code => code.type === type.id)
                        .sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime())
                        .map(code => (
                          <TableRow key={code.id}>
                            <TableCell className="font-mono">{code.code}</TableCell>
                            <TableCell>{format(new Date(code.expiresAt), "dd/MM/yy")}</TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  if (window.confirm("Are you sure you want to delete this code?")) {
                                    archiveCodeMutation.mutate(code.id);
                                  }
                                }}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Used Codes */}
                <div>
                  <h3 className="font-semibold mb-2">Used Codes</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Code</TableHead>
                        <TableHead>Date Used</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {usedCodes
                        .filter(code => code.type === type.id)
                        .sort((a, b) => new Date(b.usedAt!).getTime() - new Date(a.usedAt!).getTime())
                        .map(code => (
                          <TableRow key={code.id}>
                            <TableCell className="font-mono">{code.code}</TableCell>
                            <TableCell>
                              {code.usedAt && format(new Date(code.usedAt), "dd/MM/yy")}
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}