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
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { type CarwashCode } from "@shared/schema";
import { PlusCircle, Trash2 } from "lucide-react";

export default function CodeManagement() {
  const { toast } = useToast();
  const { data: codes } = useQuery<CarwashCode[]>({ 
    queryKey: ["/api/codes"],
  });

  const createCodeMutation = useMutation({
    mutationFn: async (data: { codes: string[], type: string, expiresAt: string }) => {
      const res = await apiRequest("POST", "/api/codes", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/codes"] });
      toast({
        title: "Success",
        description: "Codes have been added",
      });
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

  const handleBulkAdd = async (type: string, event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const codesInput = formData.get("codes")?.toString() || "";
    const codes = codesInput.split("\n")
      .map(code => code.trim())
      .filter(code => code.length > 0)
      .filter(code => /^\d{5}$/.test(code)); // Only allow 5-digit codes

    const expiresAt = formData.get("expiresAt")?.toString() || "";

    if (!codes.length) {
      toast({
        title: "Error",
        description: "Please enter valid 5-digit codes",
        variant: "destructive",
      });
      return;
    }

    if (codes.length > 20) {
      toast({
        title: "Error",
        description: "Maximum 20 codes allowed per section",
        variant: "destructive",
      });
      return;
    }

    if (!expiresAt) {
      toast({
        title: "Error",
        description: "Please enter an expiry date",
        variant: "destructive",
      });
      return;
    }

    createCodeMutation.mutate({ codes, type, expiresAt });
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
                  </DialogHeader>
                  <form onSubmit={(e) => handleBulkAdd(type.id, e)} className="space-y-4">
                    <div>
                      <Label htmlFor={`${type.id}-codes`}>Enter Codes (one per line)</Label>
                      <Input
                        id={`${type.id}-codes`}
                        name="codes"
                        className="font-mono"
                        required
                        placeholder="11111&#10;11112&#10;11113"
                      />
                      <p className="text-sm text-muted-foreground mt-1">
                        Enter up to 20 five-digit codes, one per line
                      </p>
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
                    <Button type="submit" className="w-full" disabled={createCodeMutation.isPending}>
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