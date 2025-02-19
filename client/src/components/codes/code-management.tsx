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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
        description: "Code has been archived",
      });
    },
  });

  const activeCodes = codes?.filter(code => code.status === "active") || [];
  const usedCodes = codes?.filter(code => code.status === "used") || [];

  const codeTypes = [
    { id: "ultimate", label: "Ultimate" },
    { id: "deluxe", label: "Deluxe" },
    { id: "basic", label: "Basic" },
  ];

  const handleBulkAdd = async (type: string, event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const codes = formData.get("codes")?.toString().split("\n").map(code => code.trim()) || [];
    const expiresAt = formData.get("expiresAt")?.toString() || "";
    
    if (!codes.length || !expiresAt) {
      toast({
        title: "Error",
        description: "Please enter codes and expiry date",
        variant: "destructive",
      });
      return;
    }

    createCodeMutation.mutate({ codes, type, expiresAt });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Code Database</h1>
      
      <Tabs defaultValue="ultimate">
        <TabsList>
          {codeTypes.map(type => (
            <TabsTrigger key={type.id} value={type.id}>
              {type.label} Carwash Codes
            </TabsTrigger>
          ))}
        </TabsList>

        {codeTypes.map(type => (
          <TabsContent key={type.id} value={type.id}>
            <div className="space-y-6">
              {/* Active Codes */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Active Codes</CardTitle>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button>
                        <PlusCircle className="w-4 h-4 mr-2" />
                        Add Codes
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add New {type.label} Codes</DialogTitle>
                      </DialogHeader>
                      <form onSubmit={(e) => handleBulkAdd(type.id, e)} className="space-y-4">
                        <div>
                          <Label htmlFor="codes">Enter Codes (one per line)</Label>
                          <Input
                            id="codes"
                            name="codes"
                            className="font-mono"
                            required
                            minLength={5}
                            placeholder="Enter 5-digit codes"
                          />
                        </div>
                        <div>
                          <Label htmlFor="expiresAt">Expiry Date</Label>
                          <Input
                            id="expiresAt"
                            name="expiresAt"
                            type="date"
                            required
                          />
                        </div>
                        <Button type="submit" className="w-full">
                          Add Codes
                        </Button>
                      </form>
                    </DialogContent>
                  </Dialog>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Code</TableHead>
                        <TableHead>Expires</TableHead>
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
                                  if (window.confirm("Are you sure you want to archive this code?")) {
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
                </CardContent>
              </Card>

              {/* Used Codes */}
              <Card>
                <CardHeader>
                  <CardTitle>Used Codes</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Code</TableHead>
                        <TableHead>Used At</TableHead>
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
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
