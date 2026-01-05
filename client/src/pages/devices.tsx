import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Pencil, Trash2, Plus, Wifi, WifiOff, Thermometer, Droplets, MapPin, Clock, GripVertical, Gauge, BarChart3, LineChart, Map } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import AddDeviceModal from "@/components/add-device-modal";
import { ResizableBox } from "react-resizable";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import type { DeviceWithStatus, UpdateDevice, SensorData } from "@shared/schema";
import { LineChart as RechartsLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import Draggable from 'react-draggable';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const updateDeviceSchema = z.object({
  name: z.string().min(1, "Device name is required"),
  devAddr: z.string().min(1, "Device Address is required"),
  networkKey: z.string().min(1, "Network Key is required"),
  appKey: z.string().min(1, "Application Key is required"),
  latitude: z.string().optional(),
  longitude: z.string().optional(),
  temperature: z.string().optional(),
  humidity: z.string().optional(),
});

type UpdateDeviceForm = z.infer<typeof updateDeviceSchema>;

interface MapWidget {
  id: string;
  devices: string[];
  position: { x: number; y: number };
  size: { width: number; height: number };
}

// MapWidget Component
const MapWidgetComponent = ({ widget, devices, onEdit, onDelete, onPositionChange, onSizeChange }: {
  widget: MapWidget;
  devices: DeviceWithStatus[];
  onEdit: () => void;
  onDelete: () => void;
  onPositionChange: (id: string, position: { x: number; y: number }) => void;
  onSizeChange: (id: string, size: { width: number; height: number }) => void;
}) => {
  const [cardSize, setCardSize] = useState({ width: widget.size.width, height: widget.size.height });
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
  } = useDraggable({ 
    id: `map-${widget.id}`,
    disabled: isResizing
  });

  const handleDragStart = () => setIsDragging(true);
  const handleDragEnd = () => setIsDragging(false);
  const handleResizeStart = () => setIsResizing(true);
  const handleResizeStop = () => setIsResizing(false);

  const style = {
    position: 'absolute' as const,
    left: widget.position.x,
    top: widget.position.y,
    transform: CSS.Translate.toString(transform),
    zIndex: isDragging || isResizing ? 1000 : 1,
  };

  // Get devices with location data
  const devicesWithLocation = widget.devices
    .map(devAddr => devices.find(d => d.devAddr === devAddr))
    .filter(device => device && device.lastSensorData?.latitude && device.lastSensorData?.longitude)
    .map(device => ({
      ...device!,
      lat: parseFloat(device!.lastSensorData!.latitude!),
      lng: parseFloat(device!.lastSensorData!.longitude!)
    }));

  // Calculate center of map
  const center = devicesWithLocation.length > 0 
    ? {
        lat: devicesWithLocation.reduce((sum, d) => sum + d.lat, 0) / devicesWithLocation.length,
        lng: devicesWithLocation.reduce((sum, d) => sum + d.lng, 0) / devicesWithLocation.length
      }
    : { lat: 13.7563, lng: 100.5018 }; // Default to Bangkok

  return (
    <div 
      ref={setNodeRef} 
      style={style}
      className={`${isDragging ? 'opacity-80' : ''} transition-opacity`}
    >
      <div
        className="relative"
        style={{
          width: cardSize.width,
          height: cardSize.height,
          position: 'relative',
          zIndex: isResizing ? 9998 : 'auto',
          overflow: 'visible'
        }}
      >
        <div className="w-full h-full bg-white border border-gray-200 rounded-lg shadow-lg">
          <div className="flex items-center justify-between p-3 border-b bg-gray-50 rounded-t-lg">
            <div className="flex items-center gap-2">
              <div
                {...attributes}
                {...listeners}
                onMouseDown={handleDragStart}
                onMouseUp={handleDragEnd}
                className="cursor-grab active:cursor-grabbing p-2 rounded hover:bg-gray-100 touch-none"
                style={{ touchAction: 'none' }}
              >
                <GripVertical className="h-4 w-4 text-gray-400" />
              </div>
              <h3 className="font-medium text-sm">
                แผนที่ - {widget.devices.length} อุปกรณ์
              </h3>
            </div>
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={onEdit}
                className="h-6 w-6 p-0"
              >
                <Pencil className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onDelete}
                className="h-6 w-6 p-0"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>
          <div className="p-3 overflow-hidden" style={{ height: 'calc(100% - 60px)' }}>
            {devicesWithLocation.length > 0 ? (
              <MapContainer
                center={[center.lat, center.lng]}
                zoom={13}
                style={{ height: '100%', width: '100%' }}
                key={`${cardSize.width}-${cardSize.height}`}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                />
                {devicesWithLocation.map((device) => (
                  <Marker key={device.devAddr} position={[device.lat, device.lng]}>
                    <Popup>
                      <div className="text-sm">
                        <h4 className="font-semibold">{device.name}</h4>
                        <p>รหัส: {device.devAddr}</p>
                        {device.lastSensorData && (
                          <div className="mt-2">
                            <p>อุณหภูมิ: {device.lastSensorData.temperature}°C</p>
                            <p>ความชื้น: {device.lastSensorData.humidity}%</p>
                            <p>สถานะ: <span className={device.isOnline ? 'text-green-600' : 'text-red-600'}>
                              {device.isOnline ? 'ออนไลน์' : 'ออฟไลน์'}
                            </span></p>
                          </div>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-500">
                ไม่มีข้อมูลตำแหน่งของอุปกรณ์
              </div>
            )}
          </div>
          
          {/* Custom resize handle */}
          <div
            className={`resize-handle ${isResizing ? 'resizing' : ''}`}
            style={{
              position: 'absolute',
              right: -10,
              bottom: -10,
              width: 20,
              height: 20,
              background: isResizing ? '#22c55e' : '#6b7280',
              borderRadius: '4px',
              cursor: 'se-resize',
              zIndex: 9999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: 0.9,
              transition: 'all 0.2s ease',
              border: '2px solid white',
              boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
              pointerEvents: 'all'
            }}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsResizing(true);
              handleResizeStart();
              
              const startX = e.clientX;
              const startY = e.clientY;
              const startWidth = cardSize.width;
              const startHeight = cardSize.height;
              
              const handleMouseMove = (moveEvent: MouseEvent) => {
                const newWidth = Math.max(300, Math.min(1600, startWidth + (moveEvent.clientX - startX)));
                const newHeight = Math.max(200, Math.min(1200, startHeight + (moveEvent.clientY - startY)));
                
                const newSize = { width: newWidth, height: newHeight };
                setCardSize(newSize);
                onSizeChange(widget.id, newSize);
              };
              
              const handleMouseUp = () => {
                setIsResizing(false);
                handleResizeStop();
                document.removeEventListener('mousemove', handleMouseMove);
                document.removeEventListener('mouseup', handleMouseUp);
              };
              
              document.addEventListener('mousemove', handleMouseMove);
              document.addEventListener('mouseup', handleMouseUp);
            }}
          >
            <div
              style={{
                width: '10px',
                height: '10px',
                background: 'white',
                borderRadius: '2px',
                transform: 'rotate(45deg)',
                pointerEvents: 'none'
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// Circular Gauge Component
function CircularGauge({ value, maxValue, color, label, unit }: {
  value: number;
  maxValue: number;
  color: string;
  label: string;
  unit: string;
}) {
  const percentage = Math.min((value / maxValue) * 100, 100);
  const strokeDasharray = 2 * Math.PI * 45; // r=45
  const strokeDashoffset = strokeDasharray - (strokeDasharray * percentage) / 100;

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-24 h-24">
        <svg className="w-24 h-24 transform -rotate-90" viewBox="0 0 100 100">
          {/* Background circle */}
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="#e5e7eb"
            strokeWidth="8"
          />
          {/* Progress circle */}
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="text-sm font-bold">{value.toFixed(1)}</div>
            <div className="text-xs text-gray-500">{unit}</div>
          </div>
        </div>
      </div>
      <div className="text-xs font-medium text-gray-600 mt-1">{label}</div>
    </div>
  );
}

// Free-position Resizable Device Card Component
function FreePositionDeviceCard({ 
  device, 
  onEdit, 
  onDelete, 
  position, 
  onPositionChange, 
  onSizeChange, 
  viewMode, 
  onViewModeChange,
  getTemperatureColor,
  getHumidityColor,
  handleGaugeClick,
  rainbowModes,
  getRainbowColor,
  rainbowTick
}: { 
  device: DeviceWithStatus; 
  onEdit: (device: DeviceWithStatus) => void; 
  onDelete: (id: number) => void; 
  position: { x: number; y: number };
  onPositionChange: (id: number, position: { x: number; y: number }) => void;
  onSizeChange: (id: number, size: { width: number; height: number }, position: { x: number; y: number }) => void;
  viewMode: 'text' | 'gauge';
  onViewModeChange: (deviceId: number, mode: 'text' | 'gauge') => void;
  getTemperatureColor: (temperature: number) => string;
  getHumidityColor: (humidity: number) => string;
  handleGaugeClick: (deviceId: string, type: 'temperature' | 'humidity') => void;
  rainbowModes: Record<string, boolean>;
  getRainbowColor: (position: number) => string;
  rainbowTick: number;
}) {
  const [cardSize, setCardSize] = useState(() => {
    // Initialize with correct size based on viewMode
    return viewMode === 'text' 
      ? { width: 280, height: 220 }
      : { width: 350, height: 280 };
  });
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  // Auto-adjust card size based on view mode
  const handleViewModeChange = (newMode: 'text' | 'gauge') => {
    const newSize = newMode === 'text' 
      ? { width: 280, height: 220 }  // Use smaller size for text mode
      : { width: 350, height: 280 }; // Use larger size for gauge mode
    
    setCardSize(newSize);
    
    // Notify parent about view mode change (which will handle size saving)
    onViewModeChange(device.id, newMode);
    onSizeChange(device.id, newSize, position);
  };
  
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
  } = useDraggable({ id: device.id.toString() });

  const formatLastSeen = (receivedAt: string | null) => {
    if (!receivedAt) return "ไม่เคยเชื่อมต่อ";
    return new Date(receivedAt).toLocaleString("th-TH");
  };

  const getConnectionStatus = (isOnline?: boolean) => {
    if (isOnline) {
      return { status: "online", text: "ออนไลน์", color: "text-green-600" };
    } else {
      return { status: "offline", text: "ออฟไลน์", color: "text-red-600" };
    }
  };

  const handleDragStart = () => setIsDragging(true);
  const handleDragEnd = () => setIsDragging(false);
  const handleResizeStart = () => setIsResizing(true);
  const handleResizeStop = () => setIsResizing(false);

  const style = {
    position: 'absolute' as const,
    left: position.x,
    top: position.y,
    transform: CSS.Translate.toString(transform),
    zIndex: isDragging || isResizing ? 1000 : 1,
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style}
      className={`${isDragging ? 'opacity-80' : ''} transition-opacity`}
    >
      <ResizableBox
        width={cardSize.width}
        height={cardSize.height}
        onResize={(e: any, { size }: { size: { width: number; height: number } }) => {
          setCardSize(size);
          onSizeChange(device.id, size, position);
        }}
        onResizeStart={handleResizeStart}
        onResizeStop={handleResizeStop}
        minConstraints={[260, 200]}
        maxConstraints={[450, 500]}
        resizeHandles={['se', 'e', 'ne', 'w', 'nw']}
        className="relative"
      >
        <Card className={`hover:shadow-lg transition-all duration-200 h-full w-full overflow-hidden border-2 ${
          isDragging ? 'shadow-2xl border-blue-400 bg-blue-50' : 
          isResizing ? 'border-green-400 bg-green-50' : 
          'border-gray-200'
        }`}>
          <CardHeader className="pb-3">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-2">
                <div
                  {...attributes}
                  {...listeners}
                  onMouseDown={handleDragStart}
                  onMouseUp={handleDragEnd}
                  className="cursor-grab active:cursor-grabbing p-2 rounded hover:bg-gray-100 touch-none"
                >
                  <GripVertical className={`text-gray-400 ${
                    cardSize.width >= 350 ? 'h-5 w-5' : 'h-4 w-4'
                  }`} />
                </div>
                <div className="min-w-0 flex-1">
                  <CardTitle className={`font-bold truncate ${
                    cardSize.width >= 350 ? 'text-xl' : cardSize.width >= 300 ? 'text-lg' : 'text-base'
                  }`}>{device.name}</CardTitle>
                  <div className="flex items-center gap-1 mt-1">
                    <div className={`w-3 h-3 rounded-full ${
                      device.isOnline ? 'bg-green-500' : 'bg-red-500'
                    }`}></div>
                    <span className={`font-semibold ${
                      cardSize.width >= 350 ? 'text-base' : 'text-sm'
                    } ${device.isOnline ? 'text-green-600' : 'text-red-600'}`}>
                      {device.isOnline ? 'ออนไลน์' : 'ออฟไลน์'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleViewModeChange(viewMode === 'text' ? 'gauge' : 'text')}
                  className={`p-0 ${cardSize.width >= 350 ? 'h-9 w-9' : 'h-8 w-8'}`}
                  title={viewMode === 'text' ? 'แสดงแบบเกจ' : 'แสดงแบบข้อความ'}
                >
                  {viewMode === 'text' ? (
                    <Gauge className={`${cardSize.width >= 350 ? 'h-4 w-4' : 'h-3 w-3'}`} />
                  ) : (
                    <BarChart3 className={`${cardSize.width >= 350 ? 'h-4 w-4' : 'h-3 w-3'}`} />
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit(device)}
                  className={`p-0 ${cardSize.width >= 350 ? 'h-9 w-9' : 'h-8 w-8'}`}
                >
                  <Pencil className={`${cardSize.width >= 350 ? 'h-4 w-4' : 'h-3 w-3'}`} />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onDelete(device.id)}
                  className={`p-0 ${cardSize.width >= 350 ? 'h-9 w-9' : 'h-8 w-8'}`}
                >
                  <Trash2 className={`${cardSize.width >= 350 ? 'h-4 w-4' : 'h-3 w-3'}`} />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0 space-y-3 overflow-y-auto" style={{ height: cardSize.height - 70 }}>
            {viewMode === 'text' ? (
              <div className={`grid gap-4 ${cardSize.width >= 350 ? 'text-base' : 'text-sm'} ${
                cardSize.width >= 320 ? 'grid-cols-2' : 'grid-cols-1'
              }`}>
                <div className="flex items-center gap-2">
                  <Thermometer className={`${
                    device.lastSensorData?.temperature 
                      ? getTemperatureColor(parseFloat(device.lastSensorData.temperature))
                      : 'text-gray-400'
                  } shrink-0 ${cardSize.width >= 350 ? 'h-5 w-5' : 'h-4 w-4'}`} />
                  <span className={`truncate font-bold ${
                    cardSize.width >= 350 ? 'text-xl' : 'text-lg'
                  } ${
                    device.lastSensorData?.temperature 
                      ? getTemperatureColor(parseFloat(device.lastSensorData.temperature))
                      : 'text-gray-500'
                  }`}>
                    {device.lastSensorData?.temperature ? `${parseFloat(device.lastSensorData.temperature).toFixed(1)}°C` : "ไม่มีข้อมูล"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Droplets className={`${
                    device.lastSensorData?.humidity 
                      ? getHumidityColor(parseFloat(device.lastSensorData.humidity))
                      : 'text-gray-400'
                  } shrink-0 ${cardSize.width >= 350 ? 'h-5 w-5' : 'h-4 w-4'}`} />
                  <span className={`truncate font-bold ${
                    cardSize.width >= 350 ? 'text-xl' : 'text-lg'
                  } ${
                    device.lastSensorData?.humidity 
                      ? getHumidityColor(parseFloat(device.lastSensorData.humidity))
                      : 'text-gray-500'
                  }`}>
                    {device.lastSensorData?.humidity ? `${parseFloat(device.lastSensorData.humidity).toFixed(0)}%` : "ไม่มีข้อมูล"}
                  </span>
                </div>
                <div className={`flex items-center gap-2 ${cardSize.width >= 320 ? 'col-span-2' : ''}`}>
                  <MapPin className={`text-green-500 shrink-0 ${
                    cardSize.width >= 350 ? 'h-4 w-4' : 'h-3 w-3'
                  }`} />
                  <span className="truncate font-semibold">
                    {device.lastSensorData?.latitude && device.lastSensorData?.longitude 
                      ? `${parseFloat(device.lastSensorData.latitude).toFixed(4)}, ${parseFloat(device.lastSensorData.longitude).toFixed(4)}`
                      : "ไม่มีข้อมูล"
                    }
                  </span>
                </div>
                <div className={`flex items-center gap-2 ${cardSize.width >= 320 ? 'col-span-2' : ''}`}>
                  <Clock className={`text-gray-500 shrink-0 ${
                    cardSize.width >= 350 ? 'h-4 w-4' : 'h-3 w-3'
                  }`} />
                  <span className="truncate font-semibold">
                    {formatLastSeen(device.lastSensorData?.receivedAt ? device.lastSensorData.receivedAt.toString() : null)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className={`flex ${cardSize.width >= 320 ? 'justify-around' : 'flex-col items-center gap-4'}`}>
                  {device.lastSensorData?.temperature && (
                    <div onClick={() => handleGaugeClick(device.devAddr, 'temperature')} className="cursor-pointer">
                      <CircularGauge
                        value={parseFloat(device.lastSensorData.temperature)}
                        maxValue={50}
                        color={(() => {
                          const key = `${device.devAddr}-temperature`;
                          if (rainbowModes[key]) {
                            return getRainbowColor(rainbowTick);
                          }
                          const temp = parseFloat(device.lastSensorData.temperature);
                          if (temp <= 10) return "#1e40af"; // น้ำเงิน
                          if (temp <= 20) return "#3b82f6"; // ฟ้า
                          if (temp <= 25) return "#93c5fd"; // ฟ้าอ่อน
                          if (temp <= 30) return "#fef3c7"; // เหลืองอ่อน
                          if (temp <= 35) return "#facc15"; // เหลือง
                          if (temp <= 40) return "#fdba74"; // ส้มอ่อน
                          if (temp <= 50) return "#f97316"; // ส้มเข้ม
                          return "#ef4444"; // แดง (51 ขึ้นไป)
                        })()}
                        label="อุณหภูมิ"
                        unit="°C"
                      />
                    </div>
                  )}
                  {device.lastSensorData?.humidity && (
                    <div onClick={() => handleGaugeClick(device.devAddr, 'humidity')} className="cursor-pointer">
                      <CircularGauge
                        value={parseFloat(device.lastSensorData.humidity)}
                        maxValue={100}
                        color={(() => {
                          const key = `${device.devAddr}-humidity`;
                          if (rainbowModes[key]) {
                            return getRainbowColor(rainbowTick);
                          }
                          const humidity = parseFloat(device.lastSensorData.humidity);
                          if (humidity <= 10) return "#ef4444"; // สีแดง
                          if (humidity <= 20) return "#f87171"; // สีแดงอ่อน
                          if (humidity <= 30) return "#fca5a5"; // สีแดงจางๆ
                          if (humidity <= 40) return "#93c5fd"; // สีฟ้าอ่อน
                          if (humidity <= 60) return "#60a5fa"; // สีฟ้าสว่าง
                          if (humidity <= 70) return "#93c5fd"; // สีฟ้าอ่อน
                          if (humidity <= 80) return "#2563eb"; // สีฟ้าเข้ม
                          if (humidity <= 90) return "#1d4ed8"; // สีน้ำเงินอ่อน
                          return "#1e3a8a"; // สีน้ำเงิน (91-100)
                        })()}
                        label="ความชื้น"
                        unit="%"
                      />
                    </div>
                  )}
                </div>
                <div className={`text-xs space-y-1 ${cardSize.width >= 350 ? 'text-sm' : ''}`}>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3 w-3 text-green-500 shrink-0" />
                    <span className="truncate">
                      {device.lastSensorData?.latitude && device.lastSensorData?.longitude 
                        ? `${parseFloat(device.lastSensorData.latitude).toFixed(4)}, ${parseFloat(device.lastSensorData.longitude).toFixed(4)}`
                        : "ไม่มีข้อมูล GPS"
                      }
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3 w-3 text-gray-500 shrink-0" />
                    <span className="truncate">
                      {formatLastSeen(device.lastSensorData?.receivedAt ? device.lastSensorData.receivedAt.toString() : null)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </ResizableBox>
    </div>
  );
}

export default function DevicesPage() {
  const [selectedDevice, setSelectedDevice] = useState<DeviceWithStatus | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isAddDeviceOpen, setIsAddDeviceOpen] = useState(false);
  const [devices, setDevices] = useState<DeviceWithStatus[]>([]);
  const [devicePositions, setDevicePositions] = useState<Record<number, { x: number; y: number }>>({});
  const [isChartDialogOpen, setIsChartDialogOpen] = useState(false);
  const [selectedChartDevices, setSelectedChartDevices] = useState<string[]>([]);
  const [chartTimeRange, setChartTimeRange] = useState<string>("24h");
  const [chartType, setChartType] = useState<string>("temperature"); // "temperature" or "humidity"
  // Use localStorage to persist chart widgets across sessions
  const [chartWidgets, setChartWidgets] = useState<Array<{
    id: string;
    devices: string[];
    timeRange: string;
    chartType: string;
    refreshInterval?: number;
    position: { x: number; y: number };
    size: { width: number; height: number };
  }>>(() => {
    // Load from localStorage on page load
    const saved = localStorage.getItem('chart-widgets');
    try {
      const widgets = saved ? JSON.parse(saved) : [];
      // Ensure all widgets have refreshInterval property (for backward compatibility)
      return widgets.map((widget: any) => ({
        ...widget,
        refreshInterval: widget.refreshInterval !== undefined ? widget.refreshInterval : 5000
      }));
    } catch {
      return [];
    }
  });

  const [mapWidgets, setMapWidgets] = useState<MapWidget[]>(() => {
    // Load from localStorage on page load
    const saved = localStorage.getItem('map-widgets');
    try {
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Function to get temperature color based on value
  const getTemperatureColor = (temperature: number) => {
    if (temperature <= 10) return "text-blue-800"; // น้ำเงิน
    if (temperature <= 20) return "text-blue-500"; // ฟ้า
    if (temperature <= 25) return "text-blue-300"; // ฟ้าอ่อน
    if (temperature <= 30) return "text-yellow-200"; // เหลืองอ่อน
    if (temperature <= 35) return "text-yellow-400"; // เหลือง
    if (temperature <= 40) return "text-orange-300"; // ส้มอ่อน
    if (temperature <= 50) return "text-orange-500"; // ส้มเข้ม
    return "text-red-500"; // แดง (51 ขึ้นไป)
  };

  // Function to get humidity color based on value
  const getHumidityColor = (humidity: number) => {
    if (humidity <= 10) return "text-red-500"; // สีแดง
    if (humidity <= 20) return "text-red-400"; // สีแดงอ่อน
    if (humidity <= 30) return "text-red-300"; // สีแดงจางๆ
    if (humidity <= 40) return "text-blue-300"; // สีฟ้าอ่อน
    if (humidity <= 60) return "text-blue-400"; // สีฟ้าสว่าง
    if (humidity <= 70) return "text-blue-300"; // สีฟ้าอ่อน
    if (humidity <= 80) return "text-blue-600"; // สีฟ้าเข้ม
    if (humidity <= 90) return "text-blue-700"; // สีน้ำเงินอ่อน
    return "text-blue-900"; // สีน้ำเงิน (91-100)
  };

  // Function to get rainbow colors based on position
  const getRainbowColor = (position: number) => {
    const colors = [
      "#ff0000", // แดง
      "#ff7f00", // ส้ม
      "#ffff00", // เหลือง
      "#00ff00", // เขียว
      "#0000ff", // น้ำเงิน
      "#4b0082", // คราม
      "#9400d3"  // ม่วง
    ];
    return colors[position % colors.length];
  };

  // Separate state for rainbow animation that doesn't affect chart queries
  const [rainbowTick, setRainbowTick] = useState(0);

  // Handle gauge clicks for rainbow mode
  const handleGaugeClick = (deviceId: string, type: 'temperature' | 'humidity') => {
    const key = `${deviceId}-${type}`;
    const currentCount = gaugeClickCounts[key] || 0;
    const newCount = currentCount + 1;
    
    setGaugeClickCounts(prev => ({
      ...prev,
      [key]: newCount
    }));

    // Toggle rainbow mode every 5 clicks
    if (newCount % 5 === 0) {
      setRainbowModes(prev => ({
        ...prev,
        [key]: !prev[key]
      }));
    }
  };

  // Chart widget positions and sizes - derived from chartWidgets state
  const chartWidgetPositions = React.useMemo(() => {
    const positions: Record<number, { x: number; y: number }> = {};
    chartWidgets.forEach((widget, index) => {
      positions[index] = widget.position;
    });
    return positions;
  }, [chartWidgets]);

  const chartWidgetSizes = React.useMemo(() => {
    const sizes: Record<number, { width: number; height: number }> = {};
    chartWidgets.forEach((widget, index) => {
      sizes[index] = widget.size;
    });
    return sizes;
  }, [chartWidgets]);
  
  // Initialize device view modes and sizes from localStorage
  React.useEffect(() => {
    // Load view modes
    const savedViewModes = localStorage.getItem('device-view-modes');
    if (savedViewModes) {
      try {
        setDeviceViewModes(JSON.parse(savedViewModes));
      } catch (error) {
        console.error('Failed to parse saved view modes:', error);
      }
    }
    
    // Load device sizes
    const savedSizes = localStorage.getItem('device-sizes');
    if (savedSizes) {
      try {
        setDeviceSizes(JSON.parse(savedSizes));
      } catch (error) {
        console.error('Failed to parse saved device sizes:', error);
      }
    }
  }, []);
  const [isEditingWidget, setIsEditingWidget] = useState<string | null>(null);
  const [isEditingMapWidget, setIsEditingMapWidget] = useState<string | null>(null);
  const [isMapEditDialogOpen, setIsMapEditDialogOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor)
  );

  const { data: devicesData, isLoading } = useQuery<DeviceWithStatus[]>({
    queryKey: ["/api/devices"],
    queryFn: async () => {
      const response = await apiRequest("/api/devices");
      const data = await response.json();
      
      // For each device, get the latest sensor data to determine online status
      const devicesWithStatus = await Promise.all(
        data.map(async (device: Device) => {
          try {
            const sensorResponse = await apiRequest(`/api/sensor-data?devAddr=${device.devAddr}&limit=1`);
            const sensorData = await sensorResponse.json();
            const lastSensorData = sensorData[0] || null;
            
            const isOnline = lastSensorData ? 
              (Date.now() - new Date(lastSensorData.receivedAt).getTime()) <= 3 * 60 * 1000 : // 3 minutes
              false;
            
            return {
              ...device,
              lastSensorData,
              isOnline
            };
          } catch (error) {
            return {
              ...device,
              lastSensorData: null,
              isOnline: false
            };
          }
        })
      );
      
      return devicesWithStatus;
    },
    refetchInterval: 5000, // Refetch every 5 seconds for real-time updates
    refetchOnWindowFocus: false, // Prevent refetch on window focus to reduce conflicts
    refetchOnMount: true, // Always refetch on component mount
    staleTime: 0, // Always consider data stale to show real-time updates
  });

  // Query for chart data - support multiple devices
  const { data: chartData, isLoading: isChartLoading } = useQuery<Record<string, SensorData[]>>({
    queryKey: ["/api/sensor-data", selectedChartDevices, chartTimeRange],
    queryFn: async () => {
      if (selectedChartDevices.length === 0) return {};
      
      const allData: Record<string, SensorData[]> = {};
      
      for (const devAddr of selectedChartDevices) {
        const params = new URLSearchParams({
          devAddr,
          timeRange: chartTimeRange
        });
        
        const response = await fetch(`/api/sensor-data?${params}`, {
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        });
        
        if (response.ok) {
          allData[devAddr] = await response.json();
        }
      }
      
      return allData;
    },
    enabled: selectedChartDevices.length > 0 && isChartDialogOpen,
  });

  // Function to add chart widget to devices page
  const addMapWidget = () => {
    if (selectedChartDevices.length === 0) {
      toast({
        title: "ไม่สามารถเพิ่มแผนที่ได้",
        description: "กรุณาเลือกอุปกรณ์อย่างน้อย 1 เครื่อง",
        variant: "destructive",
      });
      return;
    }

    const findAvailablePosition = () => {
      const existingPositions = [...chartWidgets, ...mapWidgets].map(w => w.position);
      let x = 50;
      let y = 50;
      const SPACING = 50;
      
      for (let attempts = 0; attempts < 20; attempts++) {
        const hasCollision = existingPositions.some(pos =>
          Math.abs(pos.x - x) < 350 && Math.abs(pos.y - y) < 250
        );
        
        if (!hasCollision) {
          return { x, y };
        }
        
        x += SPACING;
        if (x > 800) {
          x = 50;
          y += SPACING;
        }
      }
      
      return { x: 50, y: 50 };
    };

    const newWidget: MapWidget = {
      id: Date.now().toString(),
      devices: [...selectedChartDevices],
      position: findAvailablePosition(),
      size: { width: 400, height: 300 }
    };

    const newWidgets = [...mapWidgets, newWidget];
    setMapWidgets(newWidgets);
    localStorage.setItem('map-widgets', JSON.stringify(newWidgets));
    
    setIsChartDialogOpen(false);
    toast({
      title: "เพิ่มแผนที่สำเร็จ",
      description: `เพิ่มแผนที่สำหรับ ${selectedChartDevices.length} อุปกรณ์แล้ว`,
    });
  };

  const addChartWidget = () => {
    if (selectedChartDevices.length === 0) {
      toast({
        title: "ข้อผิดพลาด",
        description: "กรุณาเลือกอุปกรณ์อย่างน้อย 1 เครื่อง",
        variant: "destructive",
      });
      return;
    }

    // Find available position for new widget (avoid device cards)
    const findAvailablePosition = () => {
      const devicePosArray = Object.values(devicePositions);
      const existingWidgetPositions = chartWidgets.map(w => w.position);
      const WIDGET_WIDTH = 400;
      const WIDGET_HEIGHT = 300;
      const DEVICE_WIDTH = 320;
      const DEVICE_HEIGHT = 280;
      
      let x = 650, y = 20; // Start further right to avoid devices
      const stepX = 50, stepY = 50;
      
      const isPositionOccupied = (testX: number, testY: number) => {
        // Check collision with devices
        for (const devicePos of devicePosArray) {
          if (testX < devicePos.x + DEVICE_WIDTH &&
              testX + WIDGET_WIDTH > devicePos.x &&
              testY < devicePos.y + DEVICE_HEIGHT &&
              testY + WIDGET_HEIGHT > devicePos.y) {
            return true;
          }
        }
        
        // Check collision with other widgets
        for (const widgetPos of existingWidgetPositions) {
          if (Math.abs(widgetPos.x - testX) < WIDGET_WIDTH && 
              Math.abs(widgetPos.y - testY) < WIDGET_HEIGHT) {
            return true;
          }
        }
        
        return false;
      };
      
      while (isPositionOccupied(x, y)) {
        x += stepX;
        if (x > 1200) {
          x = 650;
          y += stepY;
        }
      }
      
      return { x, y };
    };

    const newWidget = {
      id: `chart-${Date.now()}`,
      devices: [...selectedChartDevices],
      timeRange: chartTimeRange,
      chartType: chartType,
      refreshInterval: 5000, // Default 5 seconds
      position: findAvailablePosition(),
      size: { width: 300, height: 200 }
    };

    const newWidgets = [...chartWidgets, newWidget];
    setChartWidgets(newWidgets);
    localStorage.setItem('chart-widgets', JSON.stringify(newWidgets));
    
    // Reset form and close dialog
    setSelectedChartDevices([]);
    setChartTimeRange("24h");
    setChartType("temperature");
    setIsChartDialogOpen(false);
    
    toast({
      title: "สำเร็จ",
      description: "เพิ่มกราฟลงในหน้าอุปกรณ์แล้ว",
    });
  };

  // Function to handle device selection for chart
  const toggleDeviceSelection = (devAddr: string) => {
    setSelectedChartDevices(prev => {
      if (prev.includes(devAddr)) {
        return prev.filter(d => d !== devAddr);
      } else {
        return [...prev, devAddr];
      }
    });
  };

  // Chart Widget Component (similar to FreePositionDeviceCard)
  const ChartWidget = ({ widget, devices, onEdit, onDelete, onPositionChange, onSizeChange }: {
    widget: { id: string; devices: string[]; timeRange: string; chartType: string; refreshInterval?: number; position: { x: number; y: number }; size: { width: number; height: number } };
    devices: DeviceWithStatus[];
    onEdit: () => void;
    onDelete: () => void;
    onPositionChange: (id: string, position: { x: number; y: number }) => void;
    onSizeChange: (id: string, size: { width: number; height: number }) => void;
  }) => {
    const [cardSize, setCardSize] = useState({ width: widget.size.width, height: widget.size.height });
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);

    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
    } = useDraggable({ 
      id: `chart-${widget.id}`,
      disabled: isResizing // Disable dragging while resizing
    });

    const handleDragStart = () => setIsDragging(true);
    const handleDragEnd = () => setIsDragging(false);
    const handleResizeStart = () => setIsResizing(true);
    const handleResizeStop = () => setIsResizing(false);

    const style = {
      position: 'absolute' as const,
      left: widget.position.x,
      top: widget.position.y,
      transform: CSS.Translate.toString(transform),
      zIndex: isDragging || isResizing ? 1000 : 1,
    };

    return (
      <div 
        ref={setNodeRef} 
        style={style}
        className={`${isDragging ? 'opacity-80' : ''} transition-opacity`}
      >
        <div
          className="relative chart-widget-resizable"
          style={{
            width: cardSize.width,
            height: cardSize.height,
            position: 'relative',
            zIndex: isResizing ? 9998 : 'auto',
            overflow: 'visible'
          }}
        >
          <div className="w-full h-full bg-white border border-gray-200 rounded-lg shadow-lg">
            <div className="flex items-center justify-between p-3 border-b bg-gray-50 rounded-t-lg">
              <div className="flex items-center gap-2">
                <div
                  {...attributes}
                  {...listeners}
                  onMouseDown={handleDragStart}
                  onMouseUp={handleDragEnd}
                  className="cursor-grab active:cursor-grabbing p-2 rounded hover:bg-gray-100 touch-none"
                  style={{ touchAction: 'none' }}
                >
                  <GripVertical className="h-4 w-4 text-gray-400" />
                </div>
                <h3 className="font-medium text-sm">
                  กราฟ {widget.chartType === "temperature" ? "อุณหภูมิ" : "ความชื้น"} - {widget.devices.length} อุปกรณ์
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Select 
                  value={widget.timeRange} 
                  onValueChange={(newTimeRange) => {
                    const updatedWidgets = chartWidgets.map(w => 
                      w.id === widget.id 
                        ? { ...w, timeRange: newTimeRange }
                        : w
                    );
                    setChartWidgets(updatedWidgets);
                    localStorage.setItem('chart-widgets', JSON.stringify(updatedWidgets));
                  }}
                >
                  <SelectTrigger className="w-16 h-6 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1h">1ชม</SelectItem>
                    <SelectItem value="6h">6ชม</SelectItem>
                    <SelectItem value="24h">1วัน</SelectItem>
                    <SelectItem value="7d">7วัน</SelectItem>
                    <SelectItem value="30d">30วัน</SelectItem>
                  </SelectContent>
                </Select>
                <Select 
                  value={String(widget.refreshInterval !== undefined ? widget.refreshInterval : 5000)} 
                  onValueChange={(newRefreshInterval) => {
                    const newInterval = parseInt(newRefreshInterval);
                    const updatedWidgets = chartWidgets.map(w => 
                      w.id === widget.id 
                        ? { ...w, refreshInterval: newInterval }
                        : w
                    );
                    setChartWidgets(updatedWidgets);
                    localStorage.setItem('chart-widgets', JSON.stringify(updatedWidgets));
                  }}
                >
                  <SelectTrigger className="w-20 h-6 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1000">1วิ</SelectItem>
                    <SelectItem value="5000">5วิ</SelectItem>
                    <SelectItem value="10000">10วิ</SelectItem>
                    <SelectItem value="30000">30วิ</SelectItem>
                    <SelectItem value="60000">1นาที</SelectItem>
                    <SelectItem value="0">ปิด</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onEdit}
                  className="h-6 w-6 p-0"
                >
                  <Pencil className="h-3 w-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onDelete}
                  className="h-6 w-6 p-0"
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
            <div className="p-3 overflow-hidden" style={{ height: 'calc(100% - 60px)' }}>
              <ChartWidgetContent widget={widget} devices={devices} containerSize={cardSize} widgetId={widget.id} />
            </div>
            
            {/* Custom resize handle */}
            <div
              className={`resize-handle ${isResizing ? 'resizing' : ''}`}
              style={{
                position: 'absolute',
                right: -10,
                bottom: -10,
                width: 20,
                height: 20,
                background: isResizing ? '#22c55e' : '#6b7280',
                borderRadius: '4px',
                cursor: 'se-resize',
                zIndex: 9999,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.9,
                transition: 'all 0.2s ease',
                border: '2px solid white',
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                pointerEvents: 'all'
              }}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsResizing(true);
                handleResizeStart();
                
                const startX = e.clientX;
                const startY = e.clientY;
                const startWidth = cardSize.width;
                const startHeight = cardSize.height;
                
                const handleMouseMove = (moveEvent: MouseEvent) => {
                  const newWidth = Math.max(200, Math.min(1600, startWidth + (moveEvent.clientX - startX)));
                  const newHeight = Math.max(150, Math.min(1200, startHeight + (moveEvent.clientY - startY)));
                  
                  const newSize = { width: newWidth, height: newHeight };
                  setCardSize(newSize);
                  onSizeChange(widget.id, newSize);
                };
                
                const handleMouseUp = () => {
                  setIsResizing(false);
                  handleResizeStop();
                  document.removeEventListener('mousemove', handleMouseMove);
                  document.removeEventListener('mouseup', handleMouseUp);
                };
                
                document.addEventListener('mousemove', handleMouseMove);
                document.addEventListener('mouseup', handleMouseUp);
              }}
            >
              <div
                style={{
                  width: '10px',
                  height: '10px',
                  background: 'white',
                  borderRadius: '2px',
                  transform: 'rotate(45deg)',
                  pointerEvents: 'none'
                }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Chart Widget Content Component
  const ChartWidgetContent = ({ widget, devices, containerSize, widgetId }: {
    widget: { devices: string[]; timeRange: string; chartType: string; refreshInterval?: number };
    devices: DeviceWithStatus[];
    containerSize: { width: number; height: number };
    widgetId: string;
  }) => {
    const refreshInterval = widget.refreshInterval !== undefined ? widget.refreshInterval : 5000; // Default to 5 seconds
    
    // Static query key that NEVER changes due to rainbow state
    const chartQueryKey = React.useMemo(() => {
      const key = [
        "/api/sensor-data-chart", // Different endpoint to separate from device queries
        "chart-widget", 
        widgetId, 
        JSON.stringify(widget.devices.sort()), // Ensure consistent ordering
        widget.timeRange, 
        widget.chartType
      ];
      return key;
    }, [widgetId, widget.devices, widget.timeRange, widget.chartType]);
    
    const { data: widgetChartData, refetch: refetchWidgetData } = useQuery<Record<string, SensorData[]>>({
      queryKey: chartQueryKey,
      queryFn: async () => {
        const allData: Record<string, SensorData[]> = {};
        
        // Separate chart data fetching with unique timestamp to avoid caching conflicts
        for (const devAddr of widget.devices) {
          const params = new URLSearchParams({
            devAddr,
            timeRange: widget.timeRange,
            chartWidget: 'true' // Mark as chart widget request
          });
          
          const response = await fetch(`/api/sensor-data?${params}`, {
            headers: { 
              'Content-Type': 'application/json',
              'X-Chart-Widget': widgetId // Unique header for chart widgets
            },
            credentials: 'include',
          });
          
          if (response.ok) {
            allData[devAddr] = await response.json();
          }
        }
        
        return allData;
      },
      refetchInterval: refreshInterval === 0 ? false : refreshInterval, // Disable auto-refresh if set to 0
      refetchOnWindowFocus: false, // Prevent refetch on window focus
      refetchIntervalInBackground: true, // Continue refreshing in background
      staleTime: refreshInterval === 0 ? Infinity : 0, // Cache data when refresh is disabled
      enabled: widget.devices.length > 0, // Only fetch if there are devices selected
    });

    // Memoize chart data processing to avoid unnecessary recalculations
    const deviceDataSets = React.useMemo(() => {
      if (!widgetChartData || Object.keys(widgetChartData).length === 0) return [];
      
      return Object.entries(widgetChartData).map(([devAddr, deviceData]) => {
        const device = devices.find(d => d.devAddr === devAddr);
        const deviceName = device?.name || devAddr;
        
        return {
          devAddr,
          deviceName,
          data: deviceData.map(item => ({
            time: new Date(item.receivedAt || '').toLocaleTimeString('th-TH'),
            timestamp: new Date(item.receivedAt || '').getTime(),
            value: widget.chartType === "temperature" 
              ? parseFloat(item.temperature || '0')
              : parseFloat(item.humidity || '0')
          })).sort((a, b) => a.timestamp - b.timestamp)
        };
      });
    }, [widgetChartData, widget.chartType]); // Remove devices dependency to prevent unnecessary updates

    // Create unified data structure for the chart
    const mergedData = React.useMemo(() => {
      if (deviceDataSets.length === 0) return [];
      
      // Get all unique timestamps
      const allTimestamps = new Set<number>();
      deviceDataSets.forEach(dataset => {
        dataset.data.forEach(item => allTimestamps.add(item.timestamp));
      });
      
      // Create data points with all devices
      return Array.from(allTimestamps).sort((a, b) => a - b).map(timestamp => {
        const time = new Date(timestamp).toLocaleTimeString('th-TH');
        const dataPoint: any = { time, timestamp };
        
        deviceDataSets.forEach(dataset => {
          const exactMatch = dataset.data.find(d => Math.abs(d.timestamp - timestamp) < 1000);
          if (exactMatch) {
            dataPoint[dataset.deviceName] = exactMatch.value;
          }
        });
        
        return dataPoint;
      });
    }, [deviceDataSets]);

    const deviceColors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'];

    if (!widgetChartData || Object.keys(widgetChartData).length === 0) {
      return (
        <div className="text-center py-4">
          <p className="text-sm text-muted-foreground">กำลังโหลดข้อมูลกราฟ...</p>
        </div>
      );
    }

    return (
      <div className="space-y-2">
        <div>
          <h4 className="text-xs font-medium mb-2">
            {widget.chartType === "temperature" ? "อุณหภูมิ (°C)" : "ความชื้น (%)"}
          </h4>
          <div style={{ width: '100%', height: `${Math.max(containerSize.height - 120, 200)}px` }}>
            <ResponsiveContainer width="100%" height="100%">
              <RechartsLineChart data={mergedData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="time" 
                  tick={{ fontSize: Math.max(8, Math.min(12, containerSize.width / 60)) }}
                />
                <YAxis 
                  tick={{ fontSize: Math.max(8, Math.min(12, containerSize.width / 60)) }}
                />
                <Tooltip 
                  contentStyle={{ 
                    fontSize: Math.max(10, Math.min(12, containerSize.width / 50)),
                    padding: '8px',
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    border: '1px solid #ccc',
                    borderRadius: '4px'
                  }}
                />
                <Legend 
                  wrapperStyle={{ 
                    fontSize: Math.max(8, Math.min(12, containerSize.width / 60))
                  }}
                />
                {deviceDataSets.map((dataset, index) => (
                  <Line 
                    key={dataset.devAddr}
                    type="monotone" 
                    dataKey={dataset.deviceName}
                    stroke={deviceColors[index % deviceColors.length]}
                    strokeWidth={Math.max(1, Math.min(3, containerSize.width / 250))}
                    name={dataset.deviceName}
                    connectNulls={true}
                    dot={{ 
                      fill: deviceColors[index % deviceColors.length], 
                      strokeWidth: 1, 
                      r: Math.max(2, Math.min(4, containerSize.width / 150))
                    }}
                  />
                ))}
              </RechartsLineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  };

  // Initialize devices state and positions when data loads
  React.useEffect(() => {
    if (devicesData) {
      setDevices(devicesData);
      
      // Initialize positions for new devices avoiding collisions
      const newPositions = { ...devicePositions };
      const newSizes = { ...deviceSizes };
      const CARD_WIDTH = 300;
      const CARD_HEIGHT = 240;
      const START_X = 20;
      const START_Y = 20;
      const PADDING = 20;
      let hasNewDevices = false;
      
      devicesData.forEach((device) => {
        // Initialize device size based on saved view mode or default to text mode
        const savedViewMode = deviceViewModes[device.id] || 'text';
        if (!newSizes[device.id]) {
          newSizes[device.id] = savedViewMode === 'text' 
            ? { width: 280, height: 220 }
            : { width: 350, height: 280 };
        }
        
        if (!newPositions[device.id]) {
          hasNewDevices = true;
          // Find a non-colliding position for new device using actual device size
          const deviceSize = newSizes[device.id];
          const position = findNonCollidingPositionForNewDevice(newPositions, newSizes, device.id, deviceSize.width, deviceSize.height, START_X, START_Y, PADDING);
          newPositions[device.id] = position;
        }
      });
      
      if (hasNewDevices) {
        setDevicePositions(newPositions);
      }
      setDeviceSizes(newSizes);
    }
  }, [devicesData]);

  // Helper function to find non-colliding position for new devices
  const findNonCollidingPositionForNewDevice = (
    existingPositions: { [key: number]: { x: number; y: number } }, 
    allSizes: { [key: number]: { width: number; height: number } },
    newDeviceId: number,
    cardWidth: number, 
    cardHeight: number, 
    startX: number, 
    startY: number, 
    padding: number
  ) => {
    const maxCols = 4;
    const effectiveCardWidth = cardWidth + padding;
    const effectiveCardHeight = cardHeight + padding;
    
    // Try positions in a grid pattern
    for (let row = 0; row < 20; row++) {
      for (let col = 0; col < maxCols; col++) {
        const testPosition = {
          x: startX + col * effectiveCardWidth,
          y: startY + row * effectiveCardHeight
        };
        
        // Check if this position collides with any existing device
        let hasCollision = false;
        for (const [existingIdStr, existingPos] of Object.entries(existingPositions)) {
          const existingId = parseInt(existingIdStr);
          if (existingId === newDeviceId) continue;
          
          const existingSize = allSizes[existingId] || { width: 280, height: 220 };
          
          if (testPosition.x < existingPos.x + existingSize.width &&
              testPosition.x + cardWidth > existingPos.x &&
              testPosition.y < existingPos.y + existingSize.height &&
              testPosition.y + cardHeight > existingPos.y) {
            hasCollision = true;
            break;
          }
        }
        
        // Also check against chart widgets
        if (!hasCollision) {
          for (const [widgetIdStr, widgetPos] of Object.entries(chartWidgetPositions)) {
            const widgetId = parseInt(widgetIdStr);
            const widgetSize = chartWidgetSizes[widgetId] || { width: 600, height: 450 };
            
            if (testPosition.x < widgetPos.x + widgetSize.width &&
                testPosition.x + cardWidth > widgetPos.x &&
                testPosition.y < widgetPos.y + widgetSize.height &&
                testPosition.y + cardHeight > widgetPos.y) {
              hasCollision = true;
              break;
            }
          }
        }
        
        if (!hasCollision) {
          return testPosition;
        }
      }
    }
    
    // Fallback to a position far to the right if no space found
    return {
      x: startX + maxCols * effectiveCardWidth,
      y: startY
    };
  };

  const updateDeviceMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: UpdateDevice }) => {
      const response = await apiRequest(`/api/devices/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/devices"] });
      toast({
        title: "สำเร็จ",
        description: "ข้อมูลอุปกรณ์ได้รับการอัปเดตแล้ว",
      });
      setIsEditDialogOpen(false);
      setSelectedDevice(null);
    },
    onError: (error: any) => {
      toast({
        title: "ข้อผิดพลาด",
        description: error.message || "ไม่สามารถอัปเดตข้อมูลอุปกรณ์ได้",
        variant: "destructive",
      });
    },
  });

  const deleteDeviceMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest(`/api/devices/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/devices"] });
      toast({
        title: "สำเร็จ",
        description: "อุปกรณ์ได้รับการลบแล้ว",
      });
    },
    onError: (error: any) => {
      toast({
        title: "ข้อผิดพลาด",
        description: error.message || "ไม่สามารถลบอุปกรณ์ได้",
        variant: "destructive",
      });
    },
  });

  const form = useForm<UpdateDeviceForm>({
    resolver: zodResolver(updateDeviceSchema),
    defaultValues: {
      name: "",
      devAddr: "",
      networkKey: "",
      appKey: "",
      latitude: "",
      longitude: "",
      temperature: "",
      humidity: "",
    },
  });

  const handleEditDevice = (device: DeviceWithStatus) => {
    setSelectedDevice(device);
    form.reset({
      name: device.name,
      devAddr: device.devAddr,
      networkKey: device.networkKey,
      appKey: device.appKey,
      latitude: device.lastSensorData?.latitude || "",
      longitude: device.lastSensorData?.longitude || "",
      temperature: device.lastSensorData?.temperature || "",
      humidity: device.lastSensorData?.humidity || "",
    });
    setIsEditDialogOpen(true);
  };

  const onSubmit = (data: UpdateDeviceForm) => {
    if (!selectedDevice) return;
    
    updateDeviceMutation.mutate({
      id: selectedDevice.id,
      data: {
        name: data.name,
        devAddr: data.devAddr,
        networkKey: data.networkKey,
        appKey: data.appKey,
      },
    });
  };

  const checkCollision = (position: { x: number; y: number }, size: { width: number; height: number }, excludeId: number) => {
    for (const [id, pos] of Object.entries(devicePositions)) {
      if (parseInt(id) === excludeId) continue;
      
      const otherDeviceSize = getDeviceSize(parseInt(id));
      
      // Check if rectangles overlap with proper sizes
      if (position.x < pos.x + otherDeviceSize.width &&
          position.x + size.width > pos.x &&
          position.y < pos.y + otherDeviceSize.height &&
          position.y + size.height > pos.y) {
        return true;
      }
    }
    return false;
  };

  // Store device sizes for collision detection
  const [deviceSizes, setDeviceSizes] = useState<Record<number, { width: number; height: number }>>({});
  const [deviceViewModes, setDeviceViewModes] = useState<Record<number, 'text' | 'gauge'>>({});
  // Store gauge click counts for rainbow mode
  const [gaugeClickCounts, setGaugeClickCounts] = useState<Record<string, number>>({});
  const [rainbowModes, setRainbowModes] = useState<Record<string, boolean>>({});

  // Rainbow animation effect - completely isolated from chart widgets using useRef
  const rainbowIntervalRef = React.useRef<NodeJS.Timeout | null>(null);
  
  React.useEffect(() => {
    const hasAnyRainbowMode = Object.values(rainbowModes).some(mode => mode);
    
    if (hasAnyRainbowMode && !rainbowIntervalRef.current) {
      rainbowIntervalRef.current = setInterval(() => {
        setRainbowTick(tick => tick + 1);
      }, 1000); // เปลี่ยนทุก 1 วินาที
    } else if (!hasAnyRainbowMode && rainbowIntervalRef.current) {
      clearInterval(rainbowIntervalRef.current);
      rainbowIntervalRef.current = null;
    }
    
    return () => {
      if (rainbowIntervalRef.current) {
        clearInterval(rainbowIntervalRef.current);
        rainbowIntervalRef.current = null;
      }
    };
  }, [rainbowModes]);

  const getDeviceSize = (deviceId: number) => {
    return deviceSizes[deviceId] || { width: 280, height: 220 }; // Default text mode size
  };

  // Handle view mode changes and save to localStorage
  const handleDeviceViewModeChange = (deviceId: number, newMode: 'text' | 'gauge') => {
    const updatedViewModes = {
      ...deviceViewModes,
      [deviceId]: newMode
    };
    setDeviceViewModes(updatedViewModes);
    localStorage.setItem('device-view-modes', JSON.stringify(updatedViewModes));
    
    // Also update and save device sizes
    const newSize = newMode === 'text' 
      ? { width: 280, height: 220 }  // Small size for text mode
      : { width: 350, height: 280 }; // Large size for gauge mode
    
    const updatedSizes = {
      ...deviceSizes,
      [deviceId]: newSize
    };
    setDeviceSizes(updatedSizes);
    localStorage.setItem('device-sizes', JSON.stringify(updatedSizes));
  };

  const findCollidingDevice = (position: { x: number; y: number }, excludeId: number) => {
    const movingSize = getDeviceSize(excludeId);
    
    for (const [id, pos] of Object.entries(devicePositions)) {
      if (parseInt(id) === excludeId) continue;
      
      const targetSize = getDeviceSize(parseInt(id));
      
      // Check if rectangles overlap with proper sizes
      if (position.x < pos.x + targetSize.width &&
          position.x + movingSize.width > pos.x &&
          position.y < pos.y + targetSize.height &&
          position.y + movingSize.height > pos.y) {
        return parseInt(id);
      }
    }
    return null;
  };

  const findNonCollidingPosition = (deviceId: number, preferredPosition: { x: number; y: number }, excludeIds: number[] = []) => {
    const deviceSize = getDeviceSize(deviceId);
    const CARD_WIDTH = Math.max(deviceSize.width + 20, 300);  // Add padding
    const CARD_HEIGHT = Math.max(deviceSize.height + 20, 240); // Add padding
    
    // If no collision, return preferred position
    if (!checkCollision(preferredPosition, deviceSize, deviceId)) {
      return preferredPosition;
    }

    // Try adjacent positions first (right, left, down, up)
    const adjacentOffsets = [
      { x: CARD_WIDTH, y: 0 },    // right
      { x: -CARD_WIDTH, y: 0 },   // left
      { x: 0, y: CARD_HEIGHT },   // down
      { x: 0, y: -CARD_HEIGHT },  // up
      { x: CARD_WIDTH, y: CARD_HEIGHT },    // down-right
      { x: -CARD_WIDTH, y: CARD_HEIGHT },   // down-left
      { x: CARD_WIDTH, y: -CARD_HEIGHT },   // up-right
      { x: -CARD_WIDTH, y: -CARD_HEIGHT },  // up-left
    ];

    for (const offset of adjacentOffsets) {
      const testPosition = {
        x: Math.max(0, preferredPosition.x + offset.x),
        y: Math.max(0, preferredPosition.y + offset.y)
      };
      
      // Check if this position doesn't collide with any device except excluded ones
      let hasCollision = false;
      for (const [id, pos] of Object.entries(devicePositions)) {
        const checkId = parseInt(id);
        if (checkId === deviceId || excludeIds.includes(checkId)) continue;
        
        const otherDeviceSize = getDeviceSize(checkId);
        if (testPosition.x < pos.x + otherDeviceSize.width &&
            testPosition.x + deviceSize.width > pos.x &&
            testPosition.y < pos.y + otherDeviceSize.height &&
            testPosition.y + deviceSize.height > pos.y) {
          hasCollision = true;
          break;
        }
      }
      
      if (!hasCollision) {
        return testPosition;
      }
    }
    
    // If no adjacent position is available, try extended grid positions
    for (let step = 2; step <= 4; step++) {
      for (const offset of adjacentOffsets) {
        const testPosition = {
          x: Math.max(0, preferredPosition.x + offset.x * step),
          y: Math.max(0, preferredPosition.y + offset.y * step)
        };
        
        let hasCollision = false;
        for (const [id, pos] of Object.entries(devicePositions)) {
          const checkId = parseInt(id);
          if (checkId === deviceId || excludeIds.includes(checkId)) continue;
          
          const otherDeviceSize = getDeviceSize(checkId);
          if (testPosition.x < pos.x + otherDeviceSize.width &&
              testPosition.x + deviceSize.width > pos.x &&
              testPosition.y < pos.y + otherDeviceSize.height &&
              testPosition.y + deviceSize.height > pos.y) {
            hasCollision = true;
            break;
          }
        }
        
        if (!hasCollision) {
          return testPosition;
        }
      }
    }
    
    // Fallback: return preferred position even if it collides
    return preferredPosition;
  };

  const handleDragEnd = (event: any) => {
    const { active, delta } = event;
    
    // Handle chart widget dragging
    if (active.id.startsWith('chart-')) {
      const widgetId = active.id.replace('chart-', '');
      const widget = chartWidgets.find(w => w.id === widgetId);
      
      if (delta && widget) {
        const newPosition = {
          x: Math.max(0, widget.position.x + delta.x),
          y: Math.max(0, widget.position.y + delta.y)
        };
        
        const updated = chartWidgets.map(w => 
          w.id === widgetId ? { ...w, position: newPosition } : w
        );
        setChartWidgets(updated);
        localStorage.setItem('chart-widgets', JSON.stringify(updated));
      }
      return;
    }
    
    // Handle map widget dragging
    if (active.id.startsWith('map-')) {
      const widgetId = active.id.replace('map-', '');
      const widget = mapWidgets.find(w => w.id === widgetId);
      
      if (delta && widget) {
        const newPosition = {
          x: Math.max(0, widget.position.x + delta.x),
          y: Math.max(0, widget.position.y + delta.y)
        };
        
        const updated = mapWidgets.map(w => 
          w.id === widgetId ? { ...w, position: newPosition } : w
        );
        setMapWidgets(updated);
        localStorage.setItem('map-widgets', JSON.stringify(updated));
      }
      return;
    }
    
    // Handle device dragging
    const deviceId = parseInt(active.id);
    
    if (delta && devicePositions[deviceId]) {
      const currentPosition = devicePositions[deviceId];
      const newPosition = {
        x: Math.max(0, currentPosition.x + delta.x),
        y: Math.max(0, currentPosition.y + delta.y)
      };
      
      // Check if moving to a position with another device
      const collidingDeviceId = findCollidingDevice(newPosition, deviceId);
      
      if (collidingDeviceId) {
        // Push the colliding device away
        const collidingDevicePosition = devicePositions[collidingDeviceId];
        const newCollidingPosition = findNonCollidingPosition(
          collidingDeviceId, 
          collidingDevicePosition, 
          [deviceId]
        );
        
        setDevicePositions(prev => ({
          ...prev,
          [deviceId]: newPosition,
          [collidingDeviceId]: newCollidingPosition
        }));
      } else {
        // No collision, just move to the new position
        setDevicePositions(prev => ({
          ...prev,
          [deviceId]: newPosition
        }));
      }
    }
  };

  const handlePositionChange = (id: number, position: { x: number; y: number }) => {
    // Check if moving to a position with another device
    const collidingDeviceId = findCollidingDevice(position, id);
    
    if (collidingDeviceId) {
      // Push the colliding device away
      const collidingDevicePosition = devicePositions[collidingDeviceId];
      const newCollidingPosition = findNonCollidingPosition(
        collidingDeviceId, 
        collidingDevicePosition, 
        [id]
      );
      
      setDevicePositions(prev => ({
        ...prev,
        [id]: position,
        [collidingDeviceId]: newCollidingPosition
      }));
    } else {
      // No collision, just move to the new position
      setDevicePositions(prev => ({
        ...prev,
        [id]: position
      }));
    }
  };

  const handleSizeChange = (id: number, size: { width: number; height: number }, position: { x: number; y: number }) => {
    // Save size to localStorage immediately
    const updatedSizes = {
      ...deviceSizes,
      [id]: size
    };
    setDeviceSizes(updatedSizes);
    localStorage.setItem('device-sizes', JSON.stringify(updatedSizes));
    
    // Create temporary function that uses the new sizes
    const getNewDeviceSize = (deviceId: number) => {
      return updatedSizes[deviceId] || { width: 280, height: 220 };
    };
    
    // Check for collisions with the new size using updated sizes
    const movingSize = getNewDeviceSize(id);
    let collidingDeviceId: number | null = null;
    
    for (const [deviceIdStr, pos] of Object.entries(devicePositions)) {
      const deviceId = parseInt(deviceIdStr);
      if (deviceId === id) continue;
      
      const targetSize = getNewDeviceSize(deviceId);
      
      // Check if rectangles overlap with proper sizes
      if (position.x < pos.x + targetSize.width &&
          position.x + movingSize.width > pos.x &&
          position.y < pos.y + targetSize.height &&
          position.y + movingSize.height > pos.y) {
        collidingDeviceId = deviceId;
        break;
      }
    }
    
    if (collidingDeviceId) {
      const collidingPosition = devicePositions[collidingDeviceId];
      
      // Find new position that doesn't collide with any device (including the resized one)
      const findSafePosition = (deviceId: number, preferredPos: { x: number; y: number }) => {
        const deviceSize = getNewDeviceSize(deviceId);
        const STEP = 50;
        
        // Try positions moving away from the collision
        const directions = [
          { x: STEP, y: 0 },    // right
          { x: -STEP, y: 0 },   // left
          { x: 0, y: STEP },    // down
          { x: 0, y: -STEP },   // up
          { x: STEP, y: STEP }, // down-right
          { x: -STEP, y: STEP }, // down-left
        ];
        
        for (const direction of directions) {
          const testPos = {
            x: Math.max(0, preferredPos.x + direction.x),
            y: Math.max(0, preferredPos.y + direction.y)
          };
          
          let hasCollision = false;
          for (const [checkIdStr, checkPos] of Object.entries(devicePositions)) {
            const checkId = parseInt(checkIdStr);
            if (checkId === deviceId) continue;
            
            const checkSize = getNewDeviceSize(checkId);
            
            // Also check collision with the original resizing device
            if (checkId === id) {
              if (testPos.x < position.x + movingSize.width &&
                  testPos.x + deviceSize.width > position.x &&
                  testPos.y < position.y + movingSize.height &&
                  testPos.y + deviceSize.height > position.y) {
                hasCollision = true;
                break;
              }
            } else {
              if (testPos.x < checkPos.x + checkSize.width &&
                  testPos.x + deviceSize.width > checkPos.x &&
                  testPos.y < checkPos.y + checkSize.height &&
                  testPos.y + deviceSize.height > checkPos.y) {
                hasCollision = true;
                break;
              }
            }
          }
          
          if (!hasCollision) {
            return testPos;
          }
        }
        
        return preferredPos; // fallback
      };
      
      const newCollidingPosition = findSafePosition(collidingDeviceId, collidingPosition);
      
      setDevicePositions(prev => ({
        ...prev,
        [collidingDeviceId]: newCollidingPosition
      }));
    }
  };

  const formatLastSeen = (lastSeen: string | null) => {
    if (!lastSeen) return "ไม่เคยเชื่อมต่อ";
    return new Date(lastSeen).toLocaleString("th-TH");
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-gray-200 rounded w-1/4 animate-pulse"></div>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="h-6 bg-gray-200 rounded w-1/3 mb-4 animate-pulse"></div>
                <div className="space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/2 animate-pulse"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/4 animate-pulse"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">อุปกรณ์ IoT</h1>
        <div className="flex gap-2">
          <Button 
            variant="outline"
            onClick={() => {
              // Auto-arrange devices in grid with proper spacing based on actual sizes
              const CARDS_PER_ROW = 4;
              const START_X = 20;
              const START_Y = 20;
              const PADDING = 20;
              
              const newPositions: Record<number, { x: number; y: number }> = {};
              let maxRowHeight = 0;
              let currentRowY = START_Y;
              
              devices.forEach((device, index) => {
                const deviceSize = getDeviceSize(device.id);
                const row = Math.floor(index / CARDS_PER_ROW);
                const col = index % CARDS_PER_ROW;
                
                // Start new row if needed
                if (col === 0 && index > 0) {
                  currentRowY += maxRowHeight + PADDING;
                  maxRowHeight = 0;
                }
                
                // Track max height in current row
                maxRowHeight = Math.max(maxRowHeight, deviceSize.height);
                
                newPositions[device.id] = {
                  x: START_X + col * (380 + PADDING), // Use consistent width spacing
                  y: currentRowY
                };
              });
              
              setDevicePositions(newPositions);
            }}
          >
            จัดเรียงแถว
          </Button>
          <Button 
            variant="outline"
            onClick={() => setIsChartDialogOpen(true)}
          >
            <LineChart className="h-4 w-4 mr-2" />
            กราฟ
          </Button>
          <Button 
            variant="outline"
            onClick={() => {
              // Create map widget directly with all devices that have location data
              const devicesWithLocation = devices.filter(device => 
                device.lastSensorData?.latitude && device.lastSensorData?.longitude
              );
              
              if (devicesWithLocation.length === 0) {
                toast({
                  title: "ไม่สามารถแสดงแผนที่ได้",
                  description: "ไม่มีอุปกรณ์ที่มีข้อมูลตำแหน่ง GPS",
                  variant: "destructive",
                });
                return;
              }

              const findAvailablePosition = () => {
                const existingPositions = [...chartWidgets, ...mapWidgets].map(w => w.position);
                let x = 50;
                let y = 50;
                const SPACING = 50;
                
                for (let attempts = 0; attempts < 20; attempts++) {
                  const hasCollision = existingPositions.some(pos =>
                    Math.abs(pos.x - x) < 450 && Math.abs(pos.y - y) < 350
                  );
                  
                  if (!hasCollision) {
                    return { x, y };
                  }
                  
                  x += SPACING;
                  if (x > 800) {
                    x = 50;
                    y += SPACING;
                  }
                }
                
                return { x: 50, y: 50 };
              };

              const newWidget: MapWidget = {
                id: Date.now().toString(),
                devices: devicesWithLocation.map(d => d.devAddr),
                position: findAvailablePosition(),
                size: { width: 400, height: 300 }
              };

              const newWidgets = [...mapWidgets, newWidget];
              setMapWidgets(newWidgets);
              localStorage.setItem('map-widgets', JSON.stringify(newWidgets));
              
              toast({
                title: "เพิ่มแผนที่สำเร็จ",
                description: `แสดงตำแหน่ง ${devicesWithLocation.length} อุปกรณ์`,
              });
            }}
          >
            <Map className="h-4 w-4 mr-2" />
            แผนที่
          </Button>
          <Button onClick={() => setIsAddDeviceOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            เพิ่มอุปกรณ์
          </Button>
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <div className="relative min-h-screen w-full">
          {devices.map((device) => (
            <FreePositionDeviceCard
              key={device.id}
              device={device}
              position={devicePositions[device.id] || { x: 0, y: 0 }}
              onPositionChange={handlePositionChange}
              onSizeChange={handleSizeChange}
              viewMode={deviceViewModes[device.id] || 'text'}
              onViewModeChange={handleDeviceViewModeChange}
              onEdit={handleEditDevice}
              onDelete={(id) => deleteDeviceMutation.mutate(id)}
              getTemperatureColor={getTemperatureColor}
              getHumidityColor={getHumidityColor}
              handleGaugeClick={handleGaugeClick}
              rainbowModes={rainbowModes}
              getRainbowColor={getRainbowColor}
              rainbowTick={rainbowTick}
            />
          ))}
          
          {/* Chart Widgets positioned as free elements */}
          {chartWidgets.map((widget) => (
            <ChartWidget
              key={widget.id}
              widget={widget}
              devices={devices}
              onEdit={() => setIsEditingWidget(widget.id)}
              onDelete={() => {
                const filtered = chartWidgets.filter(w => w.id !== widget.id);
                setChartWidgets(filtered);
                localStorage.setItem('chart-widgets', JSON.stringify(filtered));
              }}
              onPositionChange={(id, position) => {
                const updated = chartWidgets.map(w => 
                  w.id === id ? { ...w, position } : w
                );
                setChartWidgets(updated);
                localStorage.setItem('chart-widgets', JSON.stringify(updated));
              }}
              onSizeChange={(id, size) => {
                const updated = chartWidgets.map(w => 
                  w.id === id ? { ...w, size } : w
                );
                setChartWidgets(updated);
                localStorage.setItem('chart-widgets', JSON.stringify(updated));
              }}
            />
          ))}

          {/* Map Widgets positioned as free elements */}
          {mapWidgets.map((widget) => (
            <MapWidgetComponent
              key={widget.id}
              widget={widget}
              devices={devices}
              onEdit={() => {
                setSelectedChartDevices(widget.devices);
                setIsEditingMapWidget(widget.id);
                setIsMapEditDialogOpen(true);
              }}
              onDelete={() => {
                const filtered = mapWidgets.filter(w => w.id !== widget.id);
                setMapWidgets(filtered);
                localStorage.setItem('map-widgets', JSON.stringify(filtered));
              }}
              onPositionChange={(id: string, position: { x: number; y: number }) => {
                const updated = mapWidgets.map(w => 
                  w.id === id ? { ...w, position } : w
                );
                setMapWidgets(updated);
                localStorage.setItem('map-widgets', JSON.stringify(updated));
              }}
              onSizeChange={(id: string, size: { width: number; height: number }) => {
                const updated = mapWidgets.map(w => 
                  w.id === id ? { ...w, size } : w
                );
                setMapWidgets(updated);
                localStorage.setItem('map-widgets', JSON.stringify(updated));
              }}
            />
          ))}
          
          {devices.length === 0 && (
            <Card className="absolute top-20 left-1/2 transform -translate-x-1/2">
              <CardContent className="text-center py-12">
                <p className="text-muted-foreground">ไม่มีอุปกรณ์ที่ลงทะเบียนไว้</p>
              </CardContent>
            </Card>
          )}
        </div>
      </DndContext>



      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>แก้ไขข้อมูลอุปกรณ์</DialogTitle>
            <DialogDescription>
              อัปเดตข้อมูลอุปกรณ์ IoT และข้อมูลเซ็นเซอร์
            </DialogDescription>
          </DialogHeader>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ชื่ออุปกรณ์</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="devAddr"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Device Address</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="networkKey"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Network Key</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="appKey"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Application Key</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <Separator />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="latitude"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ละติจูด</FormLabel>
                      <FormControl>
                        <Input {...field} type="number" step="any" placeholder="เช่น 13.736717" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="longitude"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ลองจิจูด</FormLabel>
                      <FormControl>
                        <Input {...field} type="number" step="any" placeholder="เช่น 100.523186" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="temperature"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>อุณหภูมิ (°C)</FormLabel>
                      <FormControl>
                        <Input {...field} type="number" step="any" placeholder="เช่น 25.5" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="humidity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ความชื้น (%)</FormLabel>
                      <FormControl>
                        <Input {...field} type="number" step="any" placeholder="เช่น 65" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditDialogOpen(false)}
                >
                  ยกเลิก
                </Button>
                <Button type="submit" disabled={updateDeviceMutation.isPending}>
                  {updateDeviceMutation.isPending ? "กำลังบันทึก..." : "บันทึก"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Chart Dialog */}
      <Dialog open={isChartDialogOpen} onOpenChange={setIsChartDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>กราฟข้อมูลเซนเซอร์</DialogTitle>
            <DialogDescription>
              เลือกอุปกรณ์และระยะเวลาที่ต้องการดูข้อมูล
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="device-select">เลือกอุปกรณ์ (เลือกได้หลายตัว)</Label>
                <div className="space-y-2 max-h-40 overflow-y-auto border rounded-md p-2">
                  {devices.map((device) => (
                    <div key={device.devAddr} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id={`device-${device.devAddr}`}
                        checked={selectedChartDevices.includes(device.devAddr)}
                        onChange={() => toggleDeviceSelection(device.devAddr)}
                        className="rounded"
                      />
                      <label 
                        htmlFor={`device-${device.devAddr}`}
                        className="text-sm cursor-pointer flex-1"
                      >
                        {device.name} ({device.devAddr})
                      </label>
                    </div>
                  ))}
                </div>
              </div>
              
              <div>
                <Label htmlFor="chart-type-select">ประเภทข้อมูล</Label>
                <Select value={chartType} onValueChange={setChartType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="temperature">อุณหภูมิ (°C)</SelectItem>
                    <SelectItem value="humidity">ความชื้น (%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="time-range-select">ระยะเวลา</Label>
                <Select value={chartTimeRange} onValueChange={setChartTimeRange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1h">1 ชั่วโมงที่ผ่านมา</SelectItem>
                    <SelectItem value="6h">6 ชั่วโมงที่ผ่านมา</SelectItem>
                    <SelectItem value="24h">24 ชั่วโมงที่ผ่านมา</SelectItem>
                    <SelectItem value="7d">7 วันที่ผ่านมา</SelectItem>
                    <SelectItem value="30d">30 วันที่ผ่านมา</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            {selectedChartDevices.length > 0 && (
              <div className="space-y-6">
                {isChartLoading ? (
                  <div className="flex justify-center items-center h-64">
                    <div className="text-lg">กำลังโหลดข้อมูล...</div>
                  </div>
                ) : chartData && Object.keys(chartData).length > 0 ? (
                  <>
                    {/* Single Chart based on selection */}
                    <div>
                      <h3 className="text-lg font-semibold mb-2">
                        {chartType === "temperature" ? "อุณหภูมิ (°C)" : "ความชื้น (%)"}
                      </h3>
                      <ResponsiveContainer width="100%" height={300}>
                        <RechartsLineChart data={(() => {
                          if (!chartData || Object.keys(chartData).length === 0) return [];
                          
                          // Prepare data for each device separately
                          const deviceDataSets = Object.entries(chartData).map(([devAddr, deviceData]) => {
                            const device = devices.find(d => d.devAddr === devAddr);
                            const deviceName = device?.name || devAddr;
                            
                            return {
                              devAddr,
                              deviceName,
                              data: deviceData.map(item => ({
                                time: new Date(item.receivedAt || '').toLocaleTimeString('th-TH'),
                                timestamp: new Date(item.receivedAt || '').getTime(),
                                value: chartType === "temperature" 
                                  ? parseFloat(item.temperature || '0')
                                  : parseFloat(item.humidity || '0')
                              })).sort((a, b) => a.timestamp - b.timestamp)
                            };
                          });

                          // Get all unique timestamps
                          const allTimestamps = new Set<number>();
                          deviceDataSets.forEach(dataset => {
                            dataset.data.forEach(item => allTimestamps.add(item.timestamp));
                          });
                          
                          // Create data points with all devices
                          return Array.from(allTimestamps).sort((a, b) => a - b).map(timestamp => {
                            const time = new Date(timestamp).toLocaleTimeString('th-TH');
                            const dataPoint: any = { time, timestamp };
                            
                            deviceDataSets.forEach(dataset => {
                              const exactMatch = dataset.data.find(d => Math.abs(d.timestamp - timestamp) < 1000);
                              if (exactMatch) {
                                dataPoint[dataset.deviceName] = exactMatch.value;
                              }
                            });
                            
                            return dataPoint;
                          });
                        })()}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="time" />
                          <YAxis />
                          <Tooltip />
                          <Legend />
                          {Object.entries(chartData).map(([devAddr, data], index) => {
                            const device = devices.find(d => d.devAddr === devAddr);
                            const colors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'];
                            const deviceName = device?.name || devAddr;
                            return (
                              <Line 
                                key={devAddr}
                                type="monotone" 
                                dataKey={deviceName}
                                stroke={colors[index % colors.length]}
                                strokeWidth={2}
                                name={deviceName}
                                connectNulls={true}
                                dot={{ fill: colors[index % colors.length], strokeWidth: 1, r: 3 }}
                              />
                            );
                          })}
                        </RechartsLineChart>
                      </ResponsiveContainer>
                    </div>
                    
                    {/* Add to Page Button */}
                    <div className="flex justify-end pt-4">
                      <div className="flex gap-2">
                        <Button onClick={addChartWidget} className="bg-green-600 hover:bg-green-700">
                          <LineChart className="h-4 w-4 mr-2" />
                          เพิ่มกราฟลงหน้าอุปกรณ์
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">ไม่มีข้อมูลสำหรับอุปกรณ์และระยะเวลาที่เลือก</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Device Modal */}
      <AddDeviceModal 
        isOpen={isAddDeviceOpen} 
        onClose={() => setIsAddDeviceOpen(false)} 
      />

      {/* Widget Edit Dialog */}
      <Dialog open={isEditingWidget !== null} onOpenChange={() => setIsEditingWidget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>แก้ไขกราฟ Widget</DialogTitle>
            <DialogDescription>
              เลือกอุปกรณ์และตั้งค่าสำหรับกราฟ
            </DialogDescription>
          </DialogHeader>
          
          {isEditingWidget && (() => {
            const widget = chartWidgets.find(w => w.id === isEditingWidget);
            if (!widget) return null;

            return (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label>เลือกอุปกรณ์ (เลือกได้หลายตัว)</Label>
                    <div className="space-y-2 max-h-40 overflow-y-auto border rounded-md p-2">
                      {devices.map((device) => (
                        <div key={device.devAddr} className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id={`edit-device-${device.devAddr}`}
                            checked={widget.devices.includes(device.devAddr)}
                            onChange={() => {
                              const updated = chartWidgets.map(w => 
                                w.id === widget.id
                                  ? {
                                      ...w,
                                      devices: w.devices.includes(device.devAddr)
                                        ? w.devices.filter(d => d !== device.devAddr)
                                        : [...w.devices, device.devAddr]
                                    }
                                  : w
                              );
                              setChartWidgets(updated);
                              localStorage.setItem('chart-widgets', JSON.stringify(updated));
                            }}
                            className="rounded"
                          />
                          <label 
                            htmlFor={`edit-device-${device.devAddr}`}
                            className="text-sm cursor-pointer flex-1"
                          >
                            {device.name} ({device.devAddr})
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div>
                    <Label>ประเภทข้อมูล</Label>
                    <Select 
                      value={widget.chartType} 
                      onValueChange={(value) => {
                        const updated = chartWidgets.map(w => 
                          w.id === widget.id ? { ...w, chartType: value } : w
                        );
                        setChartWidgets(updated);
                        localStorage.setItem('chart-widgets', JSON.stringify(updated));
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="temperature">อุณหภูมิ (°C)</SelectItem>
                        <SelectItem value="humidity">ความชื้น (%)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label>ระยะเวลา</Label>
                    <Select 
                      value={widget.timeRange} 
                      onValueChange={(value) => {
                        const updated = chartWidgets.map(w => 
                          w.id === widget.id ? { ...w, timeRange: value } : w
                        );
                        setChartWidgets(updated);
                        localStorage.setItem('chart-widgets', JSON.stringify(updated));
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1h">1 ชั่วโมงที่ผ่านมา</SelectItem>
                        <SelectItem value="6h">6 ชั่วโมงที่ผ่านมา</SelectItem>
                        <SelectItem value="24h">24 ชั่วโมงที่ผ่านมา</SelectItem>
                        <SelectItem value="7d">7 วันที่ผ่านมา</SelectItem>
                        <SelectItem value="30d">30 วันที่ผ่านมา</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsEditingWidget(null)}>
                    ยกเลิก
                  </Button>
                  <Button onClick={() => setIsEditingWidget(null)}>
                    บันทึก
                  </Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Map Widget Edit Dialog */}
      <Dialog open={isMapEditDialogOpen} onOpenChange={setIsMapEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>แก้ไขการตั้งค่าแผนที่</DialogTitle>
            <DialogDescription>
              เลือกอุปกรณ์ที่ต้องการแสดงบนแผนที่
            </DialogDescription>
          </DialogHeader>
          
          {isEditingMapWidget && (() => {
            const widget = mapWidgets.find(w => w.id === isEditingMapWidget);
            if (!widget) return null;

            return (
              <div className="space-y-4">
                <div>
                  <Label>เลือกอุปกรณ์ที่มีข้อมูล GPS (เลือกได้หลายตัว)</Label>
                  <div className="space-y-2 max-h-60 overflow-y-auto border rounded-md p-4">
                    {devices.filter(device => device.lastSensorData?.latitude && device.lastSensorData?.longitude).map((device) => (
                      <div key={device.devAddr} className="flex items-center space-x-3">
                        <input
                          type="checkbox"
                          id={`map-device-${device.devAddr}`}
                          checked={widget.devices.includes(device.devAddr)}
                          onChange={() => {
                            const updated = mapWidgets.map(w => 
                              w.id === widget.id
                                ? {
                                    ...w,
                                    devices: w.devices.includes(device.devAddr)
                                      ? w.devices.filter(d => d !== device.devAddr)
                                      : [...w.devices, device.devAddr]
                                  }
                                : w
                            );
                            setMapWidgets(updated);
                            localStorage.setItem('map-widgets', JSON.stringify(updated));
                          }}
                          className="rounded"
                        />
                        <label 
                          htmlFor={`map-device-${device.devAddr}`}
                          className="text-sm cursor-pointer flex-1 flex items-center gap-2"
                        >
                          <div className={`w-3 h-3 rounded-full ${
                            device.isOnline ? 'bg-green-500' : 'bg-red-500'
                          }`}></div>
                          <span className="font-medium">{device.name}</span>
                          <span className="text-gray-500">({device.devAddr})</span>
                          {device.lastSensorData && (
                            <span className="text-xs text-gray-400">
                              {device.lastSensorData.latitude}, {device.lastSensorData.longitude}
                            </span>
                          )}
                        </label>
                      </div>
                    ))}
                  </div>
                  {devices.filter(device => device.lastSensorData?.latitude && device.lastSensorData?.longitude).length === 0 && (
                    <p className="text-sm text-gray-500 p-4">ไม่มีอุปกรณ์ที่มีข้อมูล GPS</p>
                  )}
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsMapEditDialogOpen(false);
                      setIsEditingMapWidget(null);
                    }}
                  >
                    ยกเลิก
                  </Button>
                  <Button
                    onClick={() => {
                      setIsMapEditDialogOpen(false);
                      setIsEditingMapWidget(null);
                      toast({
                        title: "บันทึกการตั้งค่าแล้ว",
                        description: "การตั้งค่าแผนที่ถูกบันทึกเรียบร้อยแล้ว",
                      });
                    }}
                  >
                    บันทึก
                  </Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}