import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertDeviceSchema } from "@shared/schema";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Plus, Info } from "lucide-react";

const formSchema = insertDeviceSchema.extend({
  name: z.string().min(1, "กรุณากรอกชื่ออุปกรณ์"),
  devAddr: z.string().min(1, "กรุณากรอก Device Address"),
  networkKey: z.string().min(1, "กรุณากรอก Network Key"),
  appKey: z.string().min(1, "กรุณากรอก Application Key"),
});

type FormData = z.infer<typeof formSchema>;

interface AddDeviceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AddDeviceModal({ isOpen, onClose }: AddDeviceModalProps) {
  const { toast } = useToast();
  
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      devAddr: "",
      networkKey: "",
      appKey: "",
    },
  });

  const addDeviceMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await apiRequest("/api/devices", {
        method: "POST",
        body: JSON.stringify(data),
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/devices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/devices-stats"] });
      toast({
        title: "สำเร็จ",
        description: "เพิ่มอุปกรณ์เรียบร้อยแล้ว",
      });
      form.reset();
      onClose();
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "ไม่ได้รับอนุญาต",
          description: "คุณออกจากระบบแล้ว กำลังเข้าสู่ระบบใหม่...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "ข้อผิดพลาด",
        description: "ไม่สามารถเพิ่มอุปกรณ์ได้ กรุณาตรวจสอบข้อมูลของคุณ",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormData) => {
    addDeviceMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Plus className="h-5 w-5 mr-2 text-primary" />
            เพิ่มอุปกรณ์ใหม่
          </DialogTitle>
          <DialogDescription>
            กรอกข้อมูลอุปกรณ์ Chirpstack เพื่อติดตามตำแหน่ง GPS อุณหภูมิ และความชื้น
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ชื่ออุปกรณ์</FormLabel>
                  <FormControl>
                    <Input placeholder="เช่น เซ็นเซอร์โหนด 01" {...field} />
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
                  <FormLabel>
                    Device Address <span className="text-red-500">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="เช่น 12345678" 
                      className="font-mono"
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    รหัสที่อยู่อุปกรณ์สำหรับดึงข้อมูล
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="networkKey"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Network Key <span className="text-red-500">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="กรอก Network Key" 
                      className="font-mono"
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    คีย์เครือข่ายสำหรับการเชื่อมต่อ
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="appKey"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Application Key <span className="text-red-500">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="กรอก Application Key" 
                      className="font-mono"
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    คีย์แอปพลิเคชันสำหรับการรับข้อมูล
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                ข้อมูลเหล่านี้สามารถหาได้จากการตั้งค่าอุปกรณ์ใน Chirpstack 
                ตรวจสอบให้แน่ใจว่าอุปกรณ์ของคุณถูกเปิดใช้งานแล้วก่อนเพิ่มที่นี่
              </AlertDescription>
            </Alert>

            <div className="flex justify-end space-x-3 pt-4">
              <Button type="button" variant="outline" onClick={handleClose}>
                ยกเลิก
              </Button>
              <Button 
                type="submit" 
                disabled={addDeviceMutation.isPending}
                className="flex items-center"
              >
                {addDeviceMutation.isPending ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                ) : (
                  <Plus className="h-4 w-4 mr-2" />
                )}
                เพิ่มอุปกรณ์
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
