import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, Thermometer, Droplets, Wifi, WifiOff, Lock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import type { DeviceWithStatus, User } from "@shared/schema";
import L from "leaflet";

// Fix for default markers in react-leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

export default function DeviceMap() {
  // Get user data for map lock settings
  const { data: user } = useQuery<User>({
    queryKey: ["/api/auth/user"],
  });
  const { data: devices, isLoading } = useQuery<DeviceWithStatus[]>({
    queryKey: ["/api/devices"],
    refetchInterval: 5000, // Refetch every 5 seconds for real-time updates
    refetchOnWindowFocus: true, // Refetch when window gains focus
    refetchOnMount: true, // Always refetch on component mount
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <MapPin className="h-5 w-5 mr-2 text-primary" />
            Device Locations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-96 w-full rounded-lg" />
        </CardContent>
      </Card>
    );
  }

  const devicesWithLocation = devices?.filter(
    (device) => device.lastSensorData?.latitude && device.lastSensorData?.longitude
  ) || [];

  // Group devices by location to handle overlapping markers
  const groupedDevices = devicesWithLocation.reduce((groups, device) => {
    const lat = Number(device.lastSensorData?.latitude || 0).toFixed(6);
    const lng = Number(device.lastSensorData?.longitude || 0).toFixed(6);
    const key = `${lat},${lng}`;
    
    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(device);
    return groups;
  }, {} as Record<string, typeof devicesWithLocation>);

  // Check if user has map lock enabled
  const isMapLocked = user?.mapLockEnabled && user?.mapLockLatitude && user?.mapLockLongitude;

  // Default center (San Francisco) if no devices with location and no map lock
  const defaultCenter: [number, number] = [37.7749, -122.4194];
  
  // Determine map center based on user preferences or device locations
  const mapCenter: [number, number] = isMapLocked && user
    ? [Number(user.mapLockLatitude), Number(user.mapLockLongitude)]
    : devicesWithLocation.length > 0
    ? [
        devicesWithLocation.reduce((sum, d) => sum + Number(d.lastSensorData?.latitude || 0), 0) / devicesWithLocation.length,
        devicesWithLocation.reduce((sum, d) => sum + Number(d.lastSensorData?.longitude || 0), 0) / devicesWithLocation.length
      ]
    : defaultCenter;

  // Determine zoom level
  const mapZoom = isMapLocked && user?.mapLockZoom 
    ? Number(user.mapLockZoom)
    : devicesWithLocation.length > 0 ? 10 : 2;

  const formatTemperature = (temp: string | null) => {
    return temp ? `${parseFloat(temp).toFixed(1)}°C` : "No data";
  };

  const formatHumidity = (humidity: string | null) => {
    return humidity ? `${parseFloat(humidity).toFixed(0)}%` : "No data";
  };

  const getConnectionStatus = (lastSeen: string | null) => {
    if (!lastSeen) return { status: "offline", text: "ไม่เคยเชื่อมต่อ", color: "text-gray-500" };
    
    const now = new Date();
    const lastSeenDate = new Date(lastSeen);
    const diffInMinutes = (now.getTime() - lastSeenDate.getTime()) / (1000 * 60);
    
    if (diffInMinutes <= 3) {
      return { status: "online", text: "เชื่อมต่อ", color: "text-green-600" };
    } else {
      return { status: "offline", text: "ออฟไลน์", color: "text-red-600" };
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center">
            <MapPin className="h-5 w-5 mr-2 text-primary" />
            Device Locations ({devicesWithLocation.length})
          </div>
          {isMapLocked && (
            <div className="flex items-center text-sm text-gray-500">
              <Lock className="h-4 w-4 mr-1" />
              Map Locked
            </div>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[600px] w-full rounded-lg overflow-hidden border">
          <MapContainer
            center={mapCenter}
            zoom={mapZoom}
            style={{ height: "100%", width: "100%" }}
            className="z-0"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {Object.entries(groupedDevices).map(([locationKey, devicesAtLocation]) => {
              const firstDevice = devicesAtLocation[0];
              const position: [number, number] = [
                Number(firstDevice.lastSensorData?.latitude || 0), 
                Number(firstDevice.lastSensorData?.longitude || 0)
              ];
              
              return (
                <Marker key={locationKey} position={position}>
                  <Popup>
                    <div className="p-2 min-w-48">
                      {devicesAtLocation.length > 1 && (
                        <div className="mb-3 p-2 bg-blue-50 rounded text-sm">
                          <strong>{devicesAtLocation.length} อุปกรณ์</strong> ในตำแหน่งนี้
                        </div>
                      )}
                      
                      {devicesAtLocation.map((device, index) => (
                        <div key={device.id} className={`${index > 0 ? 'border-t pt-3 mt-3' : ''}`}>
                          <div className="mb-2">
                            <h3 className="font-semibold text-sm">{device.name}</h3>
                            <div className="flex items-center gap-1 mt-1">
                              <div className={`w-2 h-2 rounded-full ${
                                getConnectionStatus(device.lastSensorData?.receivedAt || null).status === 'online' 
                                  ? 'bg-green-500' 
                                  : 'bg-red-500'
                              }`}></div>
                              <span className={`text-xs font-medium ${getConnectionStatus(device.lastSensorData?.receivedAt || null).color}`}>
                                {getConnectionStatus(device.lastSensorData?.receivedAt || null).text}
                              </span>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div className="flex items-center">
                              <Thermometer className="h-3 w-3 text-orange-500 mr-1" />
                              <span>{formatTemperature(device.lastSensorData?.temperature || null)}</span>
                            </div>
                            <div className="flex items-center">
                              <Droplets className="h-3 w-3 text-blue-500 mr-1" />
                              <span>{formatHumidity(device.lastSensorData?.humidity || null)}</span>
                            </div>
                          </div>
                          {device.lastSensorData?.receivedAt && (
                            <div className="mt-2 text-xs text-gray-500">
                              อัปเดต: {new Date(device.lastSensorData.receivedAt).toLocaleString('th-TH')}
                            </div>
                          )}
                        </div>
                      ))}
                      
                      <div className="mt-3 pt-2 border-t text-xs text-gray-500">
                        <div>พิกัด: {position[0].toFixed(6)}, {position[1].toFixed(6)}</div>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </div>
      </CardContent>
    </Card>
  );
}
