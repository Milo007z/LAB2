import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Settings as SettingsIcon, MapPin, Save, ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import type { User } from "@shared/schema";

export default function Settings() {
  const { toast } = useToast();
  
  // Get user data (now simplified without authentication)
  const { data: user } = useQuery<User>({
    queryKey: ["/api/auth/user"],
  });
  const [formData, setFormData] = useState({
    mapLockEnabled: false,
    mapLockLatitude: "",
    mapLockLongitude: "",
    mapLockZoom: "10",
  });

  // Initialize form data when user data loads
  useEffect(() => {
    if (user) {
      setFormData({
        mapLockEnabled: user.mapLockEnabled || false,
        mapLockLatitude: user.mapLockLatitude || "",
        mapLockLongitude: user.mapLockLongitude || "",
        mapLockZoom: user.mapLockZoom || "10",
      });
    }
  }, [user]);

  const updateSettingsMutation = useMutation({
    mutationFn: async (settings: typeof formData) => {
      const response = await apiRequest("/api/auth/user/settings", {
        method: "PATCH",
        body: JSON.stringify({
          mapLockEnabled: settings.mapLockEnabled,
          mapLockLatitude: settings.mapLockLatitude || undefined,
          mapLockLongitude: settings.mapLockLongitude || undefined,
          mapLockZoom: settings.mapLockZoom || undefined,
        }),
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Success",
        description: "Settings saved successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to save settings",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate coordinates if map lock is enabled
    if (formData.mapLockEnabled) {
      const lat = parseFloat(formData.mapLockLatitude);
      const lng = parseFloat(formData.mapLockLongitude);
      const zoom = parseFloat(formData.mapLockZoom);
      
      if (isNaN(lat) || lat < -90 || lat > 90) {
        toast({
          title: "Invalid Latitude",
          description: "Latitude must be between -90 and 90",
          variant: "destructive",
        });
        return;
      }
      
      if (isNaN(lng) || lng < -180 || lng > 180) {
        toast({
          title: "Invalid Longitude",
          description: "Longitude must be between -180 and 180",
          variant: "destructive",
        });
        return;
      }
      
      if (isNaN(zoom) || zoom < 1 || zoom > 20) {
        toast({
          title: "Invalid Zoom",
          description: "Zoom must be between 1 and 20",
          variant: "destructive",
        });
        return;
      }
    }
    
    updateSettingsMutation.mutate(formData);
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };



  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center">
                <SettingsIcon className="h-6 w-6 mr-3 text-primary" />
                Settings
              </h1>
              <p className="text-gray-600 mt-2">
                Configure your IoT monitoring preferences
              </p>
            </div>
            <Link href="/">
              <Button variant="outline" className="flex items-center">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <MapPin className="h-5 w-5 mr-2 text-primary" />
                Map Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="mapLockEnabled" className="text-base">
                    Lock Map Location
                  </Label>
                  <p className="text-sm text-gray-500">
                    Always center the map on a specific location instead of following devices
                  </p>
                </div>
                <Switch
                  id="mapLockEnabled"
                  checked={formData.mapLockEnabled}
                  onCheckedChange={(checked) => handleInputChange("mapLockEnabled", checked)}
                />
              </div>

              {formData.mapLockEnabled && (
                <>
                  <Separator />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="mapLockLatitude">
                        Latitude <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="mapLockLatitude"
                        type="number"
                        step="any"
                        placeholder="37.7749"
                        value={formData.mapLockLatitude}
                        onChange={(e) => handleInputChange("mapLockLatitude", e.target.value)}
                        required={formData.mapLockEnabled}
                      />
                      <p className="text-xs text-gray-500">Between -90 and 90</p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="mapLockLongitude">
                        Longitude <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="mapLockLongitude"
                        type="number"
                        step="any"
                        placeholder="-122.4194"
                        value={formData.mapLockLongitude}
                        onChange={(e) => handleInputChange("mapLockLongitude", e.target.value)}
                        required={formData.mapLockEnabled}
                      />
                      <p className="text-xs text-gray-500">Between -180 and 180</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="mapLockZoom">
                      Zoom Level <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="mapLockZoom"
                      type="number"
                      min="1"
                      max="20"
                      placeholder="10"
                      value={formData.mapLockZoom}
                      onChange={(e) => handleInputChange("mapLockZoom", e.target.value)}
                      required={formData.mapLockEnabled}
                    />
                    <p className="text-xs text-gray-500">Zoom level between 1 (world view) and 20 (street level)</p>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p className="text-sm text-blue-800">
                      <strong>Tip:</strong> You can find coordinates by right-clicking on any location in Google Maps 
                      or by searching for a place name followed by "coordinates" in a search engine.
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button 
              type="submit" 
              disabled={updateSettingsMutation.isPending}
              className="flex items-center"
            >
              {updateSettingsMutation.isPending ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Save Settings
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}