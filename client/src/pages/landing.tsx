import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Satellite } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gray-50">
      <Card className="w-full max-w-md">
        <CardContent className="pt-6">
          <div className="text-center">
            <Satellite className="mx-auto h-12 w-12 text-primary mb-4" />
            <h2 className="text-3xl font-bold text-gray-900 mb-2">IoT Device Monitor</h2>
            <p className="text-sm text-gray-600 mb-6">
              Monitor your Chirpstack IoT devices with real-time GPS tracking, temperature, and humidity data
            </p>
            
            <div className="space-y-4">
              <Button 
                onClick={() => window.location.href = "/api/login"}
                className="w-full"
                size="lg"
              >
                Sign In
              </Button>
              
              <div className="text-center">
                <span className="text-sm text-gray-500">
                  Secure authentication powered by your account
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
