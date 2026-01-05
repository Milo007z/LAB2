import React from "react";
import { useQuery } from "@tanstack/react-query";
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker } from "react-leaflet";
import { Thermometer, Droplets, Wifi, WifiOff, Clock, Route, Calendar, CalendarDays, Settings, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useState } from "react";
import { format, subHours, subDays, startOfDay, endOfDay } from "date-fns";
import type { DeviceWithStatus, User, SensorData } from "@shared/schema";
import L from "leaflet";

// Fix for default markers in react-leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

export default function MapPage() {
  // State for tracking line controls
  const [showTrackingLines, setShowTrackingLines] = useState(false);
  const [trackingTimeRange, setTrackingTimeRange] = useState("1h");
  const [selectedDevicesForTracking, setSelectedDevicesForTracking] = useState<string[]>([]);
  const [useCustomDateRange, setUseCustomDateRange] = useState(false);
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [startTime, setStartTime] = useState('00:00');
  const [endTime, setEndTime] = useState('23:59');
  const [customSamplingInterval, setCustomSamplingInterval] = useState('auto');
  
  // State for device visibility control
  const [selectedDevicesForDisplay, setSelectedDevicesForDisplay] = useState<number[]>([]);
  const [isDeviceSelectionOpen, setIsDeviceSelectionOpen] = useState(false);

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

  // Query for tracking data when tracking lines are enabled
  const { data: trackingData, isLoading: isTrackingLoading } = useQuery<Record<string, SensorData[]>>({
    queryKey: ["/api/sensor-data/tracking", selectedDevicesForTracking, trackingTimeRange, useCustomDateRange, startDate, endDate, startTime, endTime, customSamplingInterval],
    queryFn: async () => {
      if (selectedDevicesForTracking.length === 0) return {};
      
      const allTrackingData: Record<string, SensorData[]> = {};
      
      for (const devAddr of selectedDevicesForTracking) {
        const params = new URLSearchParams({
          devAddr,
        });

        // Add time range parameters based on mode
        if (useCustomDateRange) {
          // Custom date range mode
          const startDateTime = new Date(`${startDate}T${startTime}`);
          const endDateTime = new Date(`${endDate}T${endTime}`);
          params.append('startDate', startDateTime.toISOString());
          params.append('endDate', endDateTime.toISOString());
          // Add custom sampling interval
          if (customSamplingInterval !== 'auto') {
            params.append('samplingInterval', customSamplingInterval);
          }
        } else {
          // Preset time range mode
          params.append('timeRange', trackingTimeRange);
        }
        
        const response = await fetch(`/api/sensor-data?${params}`, {
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        });
        
        if (response.ok) {
          const data = await response.json();
          // Filter data points with valid GPS coordinates
          allTrackingData[devAddr] = data.filter((point: SensorData) => 
            point.latitude && point.longitude &&
            !isNaN(parseFloat(point.latitude)) && !isNaN(parseFloat(point.longitude))
          );
        }
      }
      
      return allTrackingData;
    },
    enabled: showTrackingLines && selectedDevicesForTracking.length > 0,
    refetchOnWindowFocus: false,
  });

  // Helper function to generate tracking colors for different devices
  const getTrackingColor = (index: number) => {
    const colors = [
      '#ff0000', // Red
      '#0000ff', // Blue  
      '#00ff00', // Green
      '#ff8c00', // Orange
      '#9400d3', // Purple
      '#ff1493', // Pink
      '#00ffff', // Cyan
      '#ffff00', // Yellow
    ];
    return colors[index % colors.length];
  };

  // Handle device selection for tracking
  const handleDeviceSelectionForTracking = (devAddr: string, checked: boolean) => {
    if (checked) {
      setSelectedDevicesForTracking(prev => [...prev, devAddr]);
    } else {
      setSelectedDevicesForTracking(prev => prev.filter(addr => addr !== devAddr));
    }
  };

  // Handle device selection for display
  const handleDeviceSelectionForDisplay = (deviceId: number, checked: boolean) => {
    if (checked) {
      setSelectedDevicesForDisplay(prev => [...prev, deviceId]);
    } else {
      setSelectedDevicesForDisplay(prev => prev.filter(id => id !== deviceId));
    }
  };

  // Initialize selectedDevicesForDisplay when devices are loaded
  React.useEffect(() => {
    if (devices && devices.length > 0) {
      // Load saved device selection from localStorage
      const savedSelection = localStorage.getItem('map-selected-devices');
      if (savedSelection) {
        try {
          const parsedSelection = JSON.parse(savedSelection);
          // Filter to only include devices that still exist
          const validSelection = parsedSelection.filter((id: number) => 
            devices.some(device => device.id === id)
          );
          setSelectedDevicesForDisplay(validSelection);
        } catch (error) {
          console.error('Failed to parse saved device selection:', error);
          // Fallback: show all devices
          setSelectedDevicesForDisplay(devices.map(device => device.id));
        }
      } else if (selectedDevicesForDisplay.length === 0) {
        // Initially show all devices if no saved selection
        setSelectedDevicesForDisplay(devices.map(device => device.id));
      }
    }
  }, [devices]);

  // Save device selection to localStorage whenever it changes
  React.useEffect(() => {
    if (selectedDevicesForDisplay.length > 0) {
      localStorage.setItem('map-selected-devices', JSON.stringify(selectedDevicesForDisplay));
    }
  }, [selectedDevicesForDisplay]);

  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Filter devices with valid coordinates from sensor data and selected for display
  const devicesWithLocation = devices?.filter(device => 
    device.lastSensorData?.latitude && device.lastSensorData?.longitude &&
    !isNaN(parseFloat(device.lastSensorData.latitude)) && !isNaN(parseFloat(device.lastSensorData.longitude)) &&
    selectedDevicesForDisplay.includes(device.id)
  ) || [];

  // Group devices by location to handle overlapping markers
  const groupedDevices = devicesWithLocation.reduce((groups, device) => {
    const lat = parseFloat(device.lastSensorData!.latitude!).toFixed(6);
    const lng = parseFloat(device.lastSensorData!.longitude!).toFixed(6);
    const key = `${lat},${lng}`;
    
    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(device);
    return groups;
  }, {} as Record<string, typeof devicesWithLocation>);

  // Check if map is locked
  const isMapLocked = user?.mapLockEnabled && 
    user?.mapLockLatitude && 
    user?.mapLockLongitude;

  // Set map center
  const defaultCenter: [number, number] = [13.736717, 100.523186]; // Bangkok
  const mapCenter: [number, number] = isMapLocked && user?.mapLockLatitude && user?.mapLockLongitude
    ? [Number(user.mapLockLatitude), Number(user.mapLockLongitude)]
    : devicesWithLocation.length > 0
    ? [parseFloat(devicesWithLocation[0].lastSensorData!.latitude!), parseFloat(devicesWithLocation[0].lastSensorData!.longitude!)]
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

  const formatLastSeen = (lastSeen: string | null) => {
    if (!lastSeen) return "ไม่เคยเชื่อมต่อ";
    return new Date(lastSeen).toLocaleString("th-TH");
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
    <div className="h-screen w-full relative">
      {/* Tracking Controls Panel */}
      <div className="absolute top-4 right-4 z-10 space-y-3">
        {/* Device Selection Button */}
        <Dialog open={isDeviceSelectionOpen} onOpenChange={setIsDeviceSelectionOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="bg-white shadow-lg w-full">
              <Settings className="h-4 w-4 mr-2" />
              แก้ไขการตั้งค่าแผนที่แสดงแผนที่
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[80vh] overflow-hidden">
            <DialogHeader>
              <DialogTitle className="flex items-center text-lg">
                แก้ไขการตั้งค่าแผนที่แสดงแผนที่
              </DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-medium mb-3">เลือกอุปกรณ์ที่มีข้อมูล GPS (เลือกได้หลายตัว)</h3>
                
                <div className="max-h-60 overflow-y-auto space-y-2 border rounded-lg p-3">
                  {devices && devices.length > 0 ? (
                    devices.map((device) => {
                      const hasLocation = device.lastSensorData?.latitude && device.lastSensorData?.longitude;
                      const connectionStatus = getConnectionStatus(device.lastSensorData?.receivedAt?.toString() || null);
                      
                      return (
                        <div key={device.id} className="flex items-center space-x-3 p-2 hover:bg-gray-50 rounded">
                          <Checkbox
                            id={`device-popup-${device.id}`}
                            checked={selectedDevicesForDisplay.includes(device.id)}
                            onCheckedChange={(checked) => handleDeviceSelectionForDisplay(device.id, checked as boolean)}
                            disabled={!hasLocation}
                          />
                          <div className="flex items-center space-x-2">
                            {connectionStatus.status === 'online' ? (
                              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                            ) : (
                              <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                            )}
                            <div className="flex-1">
                              <label 
                                htmlFor={`device-popup-${device.id}`} 
                                className={`text-sm font-medium cursor-pointer ${!hasLocation ? 'text-gray-400' : ''}`}
                              >
                                {device.name}
                              </label>
                              <div className="text-xs text-gray-500">
                                ({device.devAddr}) {hasLocation && device.lastSensorData
                                  ? `${parseFloat(device.lastSensorData.latitude!).toFixed(5)}, ${parseFloat(device.lastSensorData.longitude!).toFixed(5)}`
                                  : 'ไม่มีข้อมูล GPS'
                                }
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-sm text-gray-500 text-center py-4">
                      ไม่มีอุปกรณ์
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-between pt-4 border-t">
                <Button 
                  variant="outline" 
                  onClick={() => setIsDeviceSelectionOpen(false)}
                >
                  ยกเลิก
                </Button>
                <Button 
                  onClick={() => setIsDeviceSelectionOpen(false)}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  ยืนยัน
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Card className="w-80 shadow-lg">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center text-sm">
              <Route className="h-4 w-4 mr-2" />
              เส้นทางการเคลื่อนไหว
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="show-tracking"
                checked={showTrackingLines}
                onCheckedChange={(checked) => setShowTrackingLines(checked as boolean)}
              />
              <label htmlFor="show-tracking" className="text-sm font-medium">
                แสดงเส้นทาง
              </label>
            </div>

            {showTrackingLines && (
              <>
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="use-custom-date"
                      checked={useCustomDateRange}
                      onCheckedChange={(checked) => setUseCustomDateRange(checked as boolean)}
                    />
                    <label htmlFor="use-custom-date" className="text-sm font-medium">
                      กำหนดวันและเวลาเอง
                    </label>
                  </div>

                  {!useCustomDateRange ? (
                    <div className="space-y-2">
                      <label className="text-sm font-medium">ช่วงเวลาที่กำหนดไว้:</label>
                      <Select value={trackingTimeRange} onValueChange={setTrackingTimeRange}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="30s">30 วินาทีที่ผ่านมา</SelectItem>
                          <SelectItem value="1m">1 นาทีที่ผ่านมา</SelectItem>
                          <SelectItem value="5m">5 นาทีที่ผ่านมา</SelectItem>
                          <SelectItem value="10m">10 นาทีที่ผ่านมา</SelectItem>
                          <SelectItem value="30m">30 นาทีที่ผ่านมา</SelectItem>
                          <SelectItem value="1h">1 ชั่วโมงที่ผ่านมา</SelectItem>
                          <SelectItem value="3h">3 ชั่วโมงที่ผ่านมา</SelectItem>
                          <SelectItem value="6h">6 ชั่วโมงที่ผ่านมา</SelectItem>
                          <SelectItem value="12h">12 ชั่วโมงที่ผ่านมา</SelectItem>
                          <SelectItem value="24h">24 ชั่วโมงที่ผ่านมา</SelectItem>
                          <SelectItem value="3d">3 วันที่ผ่านมา</SelectItem>
                          <SelectItem value="7d">7 วันที่ผ่านมา</SelectItem>
                          <SelectItem value="30d">30 วันที่ผ่านมา</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div className="space-y-3 border rounded-lg p-3 bg-gray-50">
                      <div className="flex items-center gap-2 mb-2">
                        <CalendarDays className="h-4 w-4 text-primary" />
                        <span className="text-sm font-medium">กำหนดช่วงเวลาเอง</span>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label htmlFor="start-date" className="text-xs">วันที่เริ่มต้น:</Label>
                          <div className="relative">
                            <Input
                              id="start-date"
                              type="date"
                              value={startDate}
                              onChange={(e) => setStartDate(e.target.value)}
                              className="text-xs pl-8 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                            />
                            <CalendarDays className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3 w-3 text-gray-400 pointer-events-none z-10" />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="end-date" className="text-xs">วันที่สิ้นสุด:</Label>
                          <div className="relative">
                            <Input
                              id="end-date"
                              type="date"
                              value={endDate}
                              onChange={(e) => setEndDate(e.target.value)}
                              className="text-xs pl-8 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                            />
                            <CalendarDays className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3 w-3 text-gray-400 pointer-events-none z-10" />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label htmlFor="start-time" className="text-xs">เวลาเริ่มต้น:</Label>
                          <div className="relative">
                            <Input
                              id="start-time"
                              type="time"
                              value={startTime}
                              onChange={(e) => setStartTime(e.target.value)}
                              className="text-xs pl-8 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                            />
                            <Clock className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3 w-3 text-gray-400 pointer-events-none z-10" />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="end-time" className="text-xs">เวลาสิ้นสุด:</Label>
                          <div className="relative">
                            <Input
                              id="end-time"
                              type="time"
                              value={endTime}
                              onChange={(e) => setEndTime(e.target.value)}
                              className="text-xs pl-8 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                            />
                            <Clock className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3 w-3 text-gray-400 pointer-events-none z-10" />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-sm font-medium">ความถี่ในการดึงข้อมูล:</label>
                        <Select value={customSamplingInterval} onValueChange={setCustomSamplingInterval}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="auto">อัตโนมัติ (ตามช่วงเวลา)</SelectItem>
                            <SelectItem value="5s">ทุก 5 วินาที</SelectItem>
                            <SelectItem value="10s">ทุก 10 วินาที</SelectItem>
                            <SelectItem value="30s">ทุก 30 วินาที</SelectItem>
                            <SelectItem value="1m">ทุก 1 นาที</SelectItem>
                            <SelectItem value="2m">ทุก 2 นาที</SelectItem>
                            <SelectItem value="5m">ทุก 5 นาที</SelectItem>
                            <SelectItem value="10m">ทุก 10 นาที</SelectItem>
                            <SelectItem value="15m">ทุก 15 นาที</SelectItem>
                            <SelectItem value="30m">ทุก 30 นาที</SelectItem>
                            <SelectItem value="1h">ทุก 1 ชั่วโมง</SelectItem>
                            <SelectItem value="2h">ทุก 2 ชั่วโมง</SelectItem>
                            <SelectItem value="6h">ทุก 6 ชั่วโมง</SelectItem>
                            <SelectItem value="12h">ทุก 12 ชั่วโมง</SelectItem>
                            <SelectItem value="1d">ทุก 1 วัน</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="text-xs text-gray-600">
                        ช่วงเวลา: {format(new Date(`${startDate}T${startTime}`), 'dd/MM/yyyy HH:mm')} - {format(new Date(`${endDate}T${endTime}`), 'dd/MM/yyyy HH:mm')}
                        {customSamplingInterval !== 'auto' && (
                          <div className="text-blue-600 mt-1">
                            ความถี่: {customSamplingInterval === '5s' ? '5 วินาที' : 
                                    customSamplingInterval === '10s' ? '10 วินาที' : 
                                    customSamplingInterval === '30s' ? '30 วินาที' : 
                                    customSamplingInterval === '1m' ? '1 นาที' : 
                                    customSamplingInterval === '2m' ? '2 นาที' : 
                                    customSamplingInterval === '5m' ? '5 นาที' : 
                                    customSamplingInterval === '10m' ? '10 นาที' : 
                                    customSamplingInterval === '15m' ? '15 นาที' : 
                                    customSamplingInterval === '30m' ? '30 นาที' : 
                                    customSamplingInterval === '1h' ? '1 ชั่วโมง' : 
                                    customSamplingInterval === '2h' ? '2 ชั่วโมง' : 
                                    customSamplingInterval === '6h' ? '6 ชั่วโมง' : 
                                    customSamplingInterval === '12h' ? '12 ชั่วโมง' : 
                                    customSamplingInterval === '1d' ? '1 วัน' : customSamplingInterval}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">เลือกอุปกรณ์:</label>
                  <div className="max-h-32 overflow-y-auto space-y-2">
                    {devicesWithLocation.map((device) => (
                      <div key={device.devAddr} className="flex items-center space-x-2">
                        <Checkbox
                          id={`device-${device.devAddr}`}
                          checked={selectedDevicesForTracking.includes(device.devAddr)}
                          onCheckedChange={(checked) => 
                            handleDeviceSelectionForTracking(device.devAddr, checked as boolean)
                          }
                        />
                        <label 
                          htmlFor={`device-${device.devAddr}`} 
                          className="text-xs cursor-pointer truncate"
                        >
                          {device.name} ({device.devAddr})
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedDevicesForTracking.length > 0 && (
                  <div className="text-xs text-gray-600">
                    {isTrackingLoading ? (
                      <div className="flex items-center">
                        <div className="animate-spin rounded-full h-3 w-3 border-b border-primary mr-2"></div>
                        กำลังโหลดข้อมูล...
                      </div>
                    ) : trackingData && (
                      <div>
                        โหลดข้อมูลเสร็จสิ้น ({Object.keys(trackingData).length} อุปกรณ์)
                        {Object.entries(trackingData).map(([devAddr, points]) => (
                          <div key={devAddr} className="text-xs text-blue-600">
                            {devAddr}: {points.length} จุด
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <MapContainer
        center={mapCenter}
        zoom={mapZoom}
        style={{ height: "100vh", width: "100%" }}
        className="z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Render tracking lines and points */}
        {showTrackingLines && trackingData && Object.entries(trackingData).map(([devAddr, trackingPoints], deviceIndex) => {
          console.log(`Rendering tracking for ${devAddr}: ${trackingPoints.length} points`);
          
          if (trackingPoints.length === 0) {
            console.log(`Skipping ${devAddr}: no points`);
            return null;
          }
          
          const sortedPoints = trackingPoints.sort((a, b) => new Date(a.receivedAt || '').getTime() - new Date(b.receivedAt || '').getTime());
          const pathCoordinates: [number, number][] = sortedPoints.map(point => [parseFloat(point.latitude!), parseFloat(point.longitude!)]);
          
          console.log(`Path coordinates for ${devAddr}:`, pathCoordinates);
          
          const device = devices?.find(d => d.devAddr === devAddr);
          const trackingColor = getTrackingColor(deviceIndex);
          
          return (
            <React.Fragment key={`tracking-group-${devAddr}`}>
              {/* Render tracking line if we have at least 2 points */}
              {sortedPoints.length >= 2 && (
                <Polyline
                  key={`tracking-line-${devAddr}`}
                  positions={pathCoordinates}
                  color={trackingColor}
                  weight={3}
                  opacity={0.6}
                  className="tracking-line"
                />
              )}
              
              {/* Render individual tracking points */}
              {sortedPoints.map((point, pointIndex) => {
                const isStartPoint = pointIndex === 0;
                const isEndPoint = pointIndex === sortedPoints.length - 1;
                const position: [number, number] = [parseFloat(point.latitude!), parseFloat(point.longitude!)];
                
                return (
                  <CircleMarker
                    key={`tracking-point-${devAddr}-${pointIndex}`}
                    center={position}
                    radius={isStartPoint || isEndPoint ? 8 : 5}
                    color={trackingColor}
                    fillColor={isStartPoint ? '#00ff00' : isEndPoint ? '#ff0000' : trackingColor}
                    fillOpacity={0.8}
                    weight={2}
                  >
                    <Popup>
                      <div className="text-sm">
                        <strong>{device?.name || devAddr}</strong><br />
                        {isStartPoint && <span className="text-green-600 font-bold">จุดเริ่มต้น<br /></span>}
                        {isEndPoint && <span className="text-red-600 font-bold">จุดสิ้นสุด<br /></span>}
                        {!isStartPoint && !isEndPoint && <span className="text-blue-600">จุดที่ {pointIndex + 1}<br /></span>}
                        เวลา: {point.receivedAt ? format(new Date(point.receivedAt), 'dd/MM/yy HH:mm:ss') : 'ไม่ระบุ'}<br />
                        พิกัด: {parseFloat(point.latitude!).toFixed(6)}, {parseFloat(point.longitude!).toFixed(6)}<br />
                        {point.temperature && `อุณหภูมิ: ${parseFloat(point.temperature).toFixed(1)}°C`}<br />
                        {point.humidity && `ความชื้น: ${parseFloat(point.humidity).toFixed(0)}%`}
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </React.Fragment>
          );
        })}

        {/* Legacy polyline popup for line information */}
        {showTrackingLines && trackingData && Object.entries(trackingData).map(([devAddr, trackingPoints], deviceIndex) => {
          if (trackingPoints.length < 2) return null;
          
          const sortedPoints = trackingPoints.sort((a, b) => new Date(a.receivedAt || '').getTime() - new Date(b.receivedAt || '').getTime());
          const pathCoordinates: [number, number][] = sortedPoints.map(point => [parseFloat(point.latitude!), parseFloat(point.longitude!)]);
          const device = devices?.find(d => d.devAddr === devAddr);
          const trackingColor = getTrackingColor(deviceIndex);
          
          return (
            <Polyline
              key={`tracking-info-${devAddr}`}
              positions={pathCoordinates}
              color={trackingColor}
              weight={0}
              opacity={0}
              className="tracking-info-line"
            >
              <Popup>
                <div className="text-sm">
                  <strong>{device?.name || devAddr}</strong><br />
                  {useCustomDateRange ? (
                    <>
                      เส้นทาง: {format(new Date(`${startDate}T${startTime}`), 'dd/MM/yy HH:mm')} - {format(new Date(`${endDate}T${endTime}`), 'dd/MM/yy HH:mm')}<br />
                    </>
                  ) : (
                    <>
                      เส้นทางใน {trackingTimeRange === '1h' ? '1 ชั่วโมง' : 
                                 trackingTimeRange === '6h' ? '6 ชั่วโมง' :
                                 trackingTimeRange === '24h' ? '24 ชั่วโมง' :
                                 trackingTimeRange === '7d' ? '7 วัน' : '30 วัน'} ที่ผ่านมา<br />
                    </>
                  )}
                  จุดข้อมูล: {trackingPoints.length} จุด
                </div>
              </Popup>
            </Polyline>
          );
        })}
        
        {Object.entries(groupedDevices).map(([locationKey, devicesAtLocation]) => {
          const firstDevice = devicesAtLocation[0];
          const position: [number, number] = [
            parseFloat(firstDevice.lastSensorData!.latitude!), 
            parseFloat(firstDevice.lastSensorData!.longitude!)
          ];
          
          return (
            <Marker key={locationKey} position={position}>
              <Popup maxWidth={400}>
                <div className="p-2">
                  {devicesAtLocation.length > 1 && (
                    <div className="mb-3 p-2 bg-blue-50 rounded text-sm">
                      <strong>{devicesAtLocation.length} อุปกรณ์</strong> ในตำแหน่งนี้
                    </div>
                  )}
                  
                  {devicesAtLocation.map((device, index) => (
                    <div key={device.id} className={`${index > 0 ? 'border-t pt-3 mt-3' : ''}`}>
                      <div className="mb-2">
                        <h3 className="font-semibold text-lg">{device.name}</h3>
                        <div className="flex items-center gap-1 mt-1">
                          <div className={`w-2 h-2 rounded-full ${
                            getConnectionStatus(device.lastSensorData?.receivedAt?.toString() || null).status === 'online' 
                              ? 'bg-green-500' 
                              : 'bg-red-500'
                          }`}></div>
                          <span className={`text-xs font-medium ${getConnectionStatus(device.lastSensorData?.receivedAt?.toString() || null).color}`}>
                            {getConnectionStatus(device.lastSensorData?.receivedAt?.toString() || null).text}
                          </span>
                        </div>
                      </div>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                          <Thermometer className="h-4 w-4 text-red-500" />
                          <span>อุณหภูมิ: {formatTemperature(device.lastSensorData?.temperature || null)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Droplets className="h-4 w-4 text-blue-500" />
                          <span>ความชื้น: {formatHumidity(device.lastSensorData?.humidity || null)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-gray-500" />
                          <span>ครั้งสุดท้าย: {formatLastSeen(device.lastSensorData?.receivedAt?.toString() || null)}</span>
                        </div>
                      </div>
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
  );
}