import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import type { DeviceWithStatus } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { List, MoreVertical, Trash2, MapPin } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { formatDistanceToNow } from "date-fns";

export default function DeviceList() {
  const { toast } = useToast();
  const { data: devices, isLoading } = useQuery<DeviceWithStatus[]>({
    queryKey: ["/api/devices"],
  });

  const deleteDeviceMutation = useMutation({
    mutationFn: async (deviceId: number) => {
      await apiRequest(`/api/devices/${deviceId}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/devices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/devices-stats"] });
      toast({
        title: "Success",
        description: "Device deleted successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to delete device",
        variant: "destructive",
      });
    },
  });

  const simulateDataMutation = useMutation({
    mutationFn: async (deviceId: number) => {
      const response = await apiRequest(`/api/devices/${deviceId}/simulate-data`, {
        method: "POST",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/devices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/devices-stats"] });
      toast({
        title: "Success",
        description: "Sample GPS and sensor data added",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to simulate data",
        variant: "destructive",
      });
    },
  });

  const handleDeleteDevice = (deviceId: number) => {
    deleteDeviceMutation.mutate(deviceId);
  };

  const handleSimulateData = (deviceId: number) => {
    simulateDataMutation.mutate(deviceId);
  };

  const formatTemperature = (temp: string | null) => {
    return temp ? `${parseFloat(temp).toFixed(1)}°C` : "--";
  };

  const formatHumidity = (humidity: string | null) => {
    return humidity ? `${parseFloat(humidity).toFixed(0)}%` : "--";
  };

  const getStatusBadge = (isOnline: boolean) => {
    return (
      <Badge variant={isOnline ? "default" : "destructive"} className="w-3 h-3 p-0 rounded-full">
        <span className="sr-only">{isOnline ? "Online" : "Offline"}</span>
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <List className="h-5 w-5 mr-2 text-primary" />
            Devices
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-gray-200">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center">
                  <Skeleton className="w-3 h-3 rounded-full mr-3" />
                  <div>
                    <Skeleton className="h-4 w-24 mb-1" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
                <Skeleton className="h-8 w-8" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-12" />
              </div>
              <Skeleton className="h-3 w-20 mt-2" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <List className="h-5 w-5 mr-2 text-primary" />
          Devices
        </CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-gray-200">
        {!devices || (Array.isArray(devices) && devices.length === 0) ? (
          <div className="p-8 text-center">
            <List className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">No devices found</p>
            <p className="text-sm text-gray-400 mt-1">
              Add your first Chirpstack device to get started
            </p>
          </div>
        ) : (
          devices?.map((device: DeviceWithStatus) => (
            <div key={device.id} className="p-4 hover:bg-gray-50 transition-colors duration-150">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    {getStatusBadge(device.isOnline || false)}
                  </div>
                  <div className="ml-3">
                    <p className="text-base font-semibold text-gray-900">{device.name}</p>
                    <p className="text-sm text-gray-500 font-mono">{device.devAddr}</p>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem 
                      onClick={() => handleSimulateData(device.id)}
                      className="text-blue-600"
                    >
                      <MapPin className="h-4 w-4 mr-2" />
                      Add Sample Data
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => handleDeleteDevice(device.id)}
                      className="text-red-600"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete Device
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-4 text-base">
                <div>
                  <span className="text-gray-500">Temp:</span>
                  <span className="ml-1 font-semibold">
                    {formatTemperature(device.lastSensorData?.temperature)}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Humidity:</span>
                  <span className="ml-1 font-semibold">
                    {formatHumidity(device.lastSensorData?.humidity)}
                  </span>
                </div>
              </div>
              <div className="mt-2 text-sm text-gray-500">
                {device.lastSensorData?.receivedAt ? (
                  <>Last seen: {formatDistanceToNow(new Date(device.lastSensorData.receivedAt), { addSuffix: true })}</>
                ) : (
                  "Never seen"
                )}
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
