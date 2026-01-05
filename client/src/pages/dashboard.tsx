import { useQuery } from "@tanstack/react-query";
import type { User } from "@shared/schema";
import StatsOverview from "@/components/stats-overview";
import DeviceMap from "@/components/device-map";
import DeviceList from "@/components/device-list";
import AddDeviceModal from "@/components/add-device-modal";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, UserIcon, Satellite, Settings, LogOut } from "lucide-react";
import { Link } from "wouter";
import { useLogin } from "@/hooks/useLogin";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Dashboard() {
  const [isAddDeviceOpen, setIsAddDeviceOpen] = useState(false);
  const { logout } = useLogin();
  const { toast } = useToast();
  
  // Get user data (now simplified without authentication)
  const { data: user } = useQuery<User>({
    queryKey: ["/api/auth/user"],
  });

  const handleLogout = () => {
    logout();
    toast({
      title: "ออกจากระบบสำเร็จ",
      description: "ขอบคุณที่ใช้บริการ",
    });
  };

  // Get current user from localStorage
  const getCurrentUser = () => {
    try {
      const currentUser = localStorage.getItem("currentUser");
      return currentUser ? JSON.parse(currentUser) : null;
    } catch {
      return null;
    }
  };

  const currentUser = getCurrentUser();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation Header */}
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Satellite className="h-8 w-8 text-primary mr-3" />
              <h1 className="text-xl font-semibold text-gray-900">IoT Device Monitor</h1>
            </div>
            <div className="flex items-center space-x-4">
              <Button 
                onClick={() => setIsAddDeviceOpen(true)}
                className="flex items-center"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Device
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="flex items-center text-sm">
                    <UserIcon className="h-5 w-5 mr-2" />
                    {currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : (user?.firstName || user?.email || "User")}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link href="/settings" className="flex items-center">
                      <Settings className="h-4 w-4 mr-2" />
                      ตั้งค่า
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleLogout} className="flex items-center text-red-600">
                    <LogOut className="h-4 w-4 mr-2" />
                    ออกจากระบบ
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Overview */}
        <StatsOverview />

        {/* Main Dashboard Grid */}
        <div className="space-y-8 mt-8">
          {/* Map Section - ขยายให้เต็มความกว้าง */}
          <div className="w-full">
            <DeviceMap />
          </div>

          {/* Device List */}
          <div className="w-full">
            <DeviceList />
          </div>
        </div>
      </div>

      {/* Add Device Modal */}
      <AddDeviceModal 
        isOpen={isAddDeviceOpen} 
        onClose={() => setIsAddDeviceOpen(false)} 
      />
    </div>
  );
}
