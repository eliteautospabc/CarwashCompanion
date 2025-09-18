import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import {
  FileText,
  KeyRound,
  Settings,
  Users,
  BarChart2,
  ClipboardList,
  LogOut,
  Car,
  Wind,
  Wrench,
  CheckSquare
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

interface SidebarProps {
  onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: SidebarProps = {}) {
  const [location, setLocation] = useLocation();
  const { user, logout } = useAuth();

  const isOwner = user?.role === "owner";

  const handleNavClick = () => {
    onNavigate?.();
  };

  // Staff-specific navigation items  
  const staffNav = [
    { name: "General Maintenance", href: "/maintenance", icon: CheckSquare },
    { name: "Re-Wash Report", href: "/reports/rewash", icon: Car },
    { name: "Self-Serve Report", href: "/reports/self-serve", icon: Wind },
    { name: "Repairs Report", href: "/reports/repairs", icon: Wrench },
  ];

  // Owner-specific navigation items (reordered as requested)
  const ownerNav = [
    { name: "Owner Summary", href: "/owner-summary", icon: BarChart2 },
    { name: "General Maintenance", href: "/maintenance", icon: CheckSquare },
    { name: "Reports Dashboard", href: "/reports", icon: FileText },
    { name: "Code Database", href: "/codes", icon: KeyRound },
    { name: "User Management", href: "/users", icon: Users },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  // Choose navigation items based on user role
  const navigation = isOwner ? ownerNav : staffNav;

  const handleLogout = () => {
    logout();
    setLocation("/auth");
  };

  return (
    <div className="flex h-full flex-col bg-background border-r">
      <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
        {/* Logo/Header */}
        <div className="flex h-16 shrink-0 items-center px-6 border-b">
          <h1 className="text-lg font-semibold">Elite Auto Spa</h1>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 px-3 py-4">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  location === item.href
                    ? "bg-secondary text-secondary-foreground"
                    : "text-muted-foreground hover:bg-secondary/80 hover:text-secondary-foreground",
                  "group flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors touch-manipulation"
                )}
                onClick={handleNavClick}
              >
                <Icon className="mr-3 h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* User Info */}
      <div className="shrink-0 flex items-center justify-between px-6 py-4 border-t">
        <div className="flex items-center">
          <div className="ml-3">
            <p className="text-sm font-medium">{user?.username}</p>
            <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleLogout}
          className="ml-2"
          title="Logout"
        >
          <LogOut className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}