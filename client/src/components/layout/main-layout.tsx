import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { 
  Menu, 
  Satellite, 
  Cpu, 
  Map, 
  Settings,
  User as UserIcon,
  LogOut,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@shared/schema";

interface MainLayoutProps {
  children: React.ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const [location] = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  const navigation = [
    {
      name: "อุปกรณ์",
      href: "/devices",
      icon: Cpu,
      current: location === "/devices" || location === "/",
    },
    {
      name: "แผนที่",
      href: "/map",
      icon: Map,
      current: location === "/map",
    },
  ];

  const handleLogout = async () => {
    try {
      await apiRequest("/api/auth/logout", {
        method: "POST",
      });
      
      toast({
        title: "ออกจากระบบสำเร็จ",
        description: "ขอบคุณที่ใช้งาน",
      });
      
      window.location.reload();
    } catch (error) {
      console.error("Logout error:", error);
      toast({
        title: "เกิดข้อผิดพลาด",
        description: "ไม่สามารถออกจากระบบได้",
        variant: "destructive",
      });
    }
  };

  const Sidebar = ({ isCollapsed = false }: { isCollapsed?: boolean }) => (
    <div className="flex flex-col h-full">
      <div className={`flex h-16 items-center border-b ${isCollapsed ? "px-4 justify-center" : "px-6"}`}>
        <Satellite className="h-8 w-8 text-primary" />
        {!isCollapsed && <h1 className="text-xl font-semibold text-gray-900 ml-3">IoT Monitor</h1>}
      </div>
      
      <nav className={`flex-1 py-6 space-y-2 ${isCollapsed ? "px-2" : "px-4"}`}>
        {navigation.map((item) => (
          <Link key={item.name} href={item.href}>
            <div
              className={`flex items-center text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                isCollapsed ? "px-3 py-3 justify-center" : "px-4 py-3"
              } ${
                item.current
                  ? "bg-primary text-primary-foreground"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              }`}
              onClick={() => setIsSidebarOpen(false)}
              title={isCollapsed ? item.name : undefined}
            >
              <item.icon className={`h-5 w-5 ${!isCollapsed ? "mr-3" : ""}`} />
              {!isCollapsed && item.name}
            </div>
          </Link>
        ))}
      </nav>
      
      {!isCollapsed && (
        <div className="p-4 border-t">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsCollapsed(true)}
            className="w-full flex items-center justify-center"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      )}
      
      {isCollapsed && (
        <div className="p-2 border-t">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsCollapsed(false)}
            className="w-full flex items-center justify-center"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Desktop Sidebar */}
      <div className={`hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:flex-col transition-all duration-300 ${
        isCollapsed ? "lg:w-16" : "lg:w-64"
      }`}>
        <div className="flex grow flex-col gap-y-5 overflow-y-auto bg-white border-r">
          <Sidebar isCollapsed={isCollapsed} />
        </div>
      </div>

      {/* Mobile Sidebar */}
      <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden fixed top-4 left-4 z-50 bg-white shadow-md"
          >
            <Menu className="h-6 w-6" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="p-0 w-64">
          <Sidebar />
        </SheetContent>
      </Sheet>

      {/* Main content */}
      <div className={`transition-all duration-300 ${
        isCollapsed ? "lg:pl-16" : "lg:pl-64"
      }`}>
        {/* Top Navigation */}
        <header className="sticky top-0 z-40 bg-white border-b px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="lg:hidden">
              {/* Space for mobile menu button */}
            </div>
            
            <div className="flex items-center gap-4 ml-auto">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="flex items-center text-sm">
                    <UserIcon className="h-5 w-5 mr-2" />
                    {user?.firstName ? `${user.firstName} ${user.lastName}` : (user?.email || "User")}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link href="/settings">
                      <Settings className="h-4 w-4 mr-2" />
                      ตั้งค่า
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="h-4 w-4 mr-2" />
                    ออกจากระบบ
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}