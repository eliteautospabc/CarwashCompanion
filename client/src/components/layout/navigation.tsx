import { useAuth } from "@/hooks/use-auth";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { 
  Car, Wind, Wrench, 
  CheckSquare, Settings, FileText, KeyRound,
  Users, ClipboardList, MessageCircle, LogOut
} from "lucide-react";

const staffLinks = [
  { 
    href: "/reports/rewash", 
    icon: Car, 
    label: "Re-Wash" 
  },
  { 
    href: "/reports/self-serve", 
    icon: Wind, 
    label: "Self-Serve/Vacuum" 
  },
  { 
    href: "/reports/repairs", 
    icon: Wrench, 
    label: "Repairs" 
  },
  { 
    href: "/maintenance", 
    icon: CheckSquare, 
    label: "Maintenance" 
  },
];

const ownerLinks = [
  { 
    href: "/reports", 
    icon: FileText, 
    label: "Reports Dashboard" 
  },
  { 
    href: "/codes", 
    icon: KeyRound, 
    label: "Code Database" 
  },
  {
    href: "/site-maintenance",
    icon: ClipboardList,
    label: "Site Maintenance"
  },
  {
    href: "/users",
    icon: Users,
    label: "User Management"
  },
  {
    href: "/feedback/analysis",
    icon: MessageCircle,
    label: "Feedback Analysis"
  },
  { 
    href: "/settings", 
    icon: Settings, 
    label: "Settings" 
  },
];

export default function Navigation() {
  const { user } = useAuth();
  const [location] = useLocation();
  console.log("Current user role:", user?.role); // Debug log
  const links = user?.role === "owner" ? ownerLinks : staffLinks;

  return (
    <nav className="flex space-x-4 overflow-x-auto pb-2">
      {links.map(({ href, icon: Icon, label }) => (
        <Link key={href} href={href}>
          <a 
            className={cn(
              "flex items-center space-x-2 px-4 py-2 rounded-lg hover:bg-accent transition-colors",
              location === href && "bg-accent"
            )}
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </a>
        </Link>
      ))}
    </nav>
  );
}