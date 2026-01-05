import {
  users,
  devices,
  sensorData,
  type User,
  type UpsertUser,
  type Device,
  type DeviceWithStatus,
  type SensorData,
  type InsertDevice,
  type InsertSensorData,
  type UpdateDevice,
  type UpdateUserSettings,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, gte, and } from "drizzle-orm";

// Interface for storage operations
export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: UpsertUser): Promise<User>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUserSettings(id: string, settings: UpdateUserSettings): Promise<User | undefined>;
  
  // Device operations
  createDevice(device: InsertDevice): Promise<Device>;
  getDevicesByUserId(userId: string): Promise<DeviceWithStatus[]>;
  getDevice(id: number): Promise<Device | undefined>;
  getDeviceByDevAddr(devAddr: string): Promise<Device | undefined>;
  updateDevice(id: number, updates: UpdateDevice): Promise<Device | undefined>;
  deleteDevice(id: number): Promise<void>;
  getDeviceStats(userId: string): Promise<{
    totalDevices: number;
    avgTemperature: number | null;
    avgHumidity: number | null;
  }>;
  
  // Sensor data operations
  insertSensorData(data: InsertSensorData): Promise<SensorData>;
  getSensorDataByDevAddr(devAddr: string, limit?: number): Promise<SensorData[]>;
  getSensorDataByTimeRange(devAddr: string, hours: number): Promise<SensorData[]>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  // (IMPORTANT) these user operations are mandatory for Replit Auth.

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .returning();
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async updateUserSettings(id: string, settings: UpdateUserSettings): Promise<User | undefined> {
    const updateData: any = {
      updatedAt: new Date(),
    };
    
    if (settings.mapLockLatitude !== undefined) updateData.mapLockLatitude = settings.mapLockLatitude.toString();
    if (settings.mapLockLongitude !== undefined) updateData.mapLockLongitude = settings.mapLockLongitude.toString();
    if (settings.mapLockZoom !== undefined) updateData.mapLockZoom = settings.mapLockZoom.toString();
    if (settings.mapLockEnabled !== undefined) updateData.mapLockEnabled = settings.mapLockEnabled;

    const [user] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  // Device operations
  async createDevice(device: InsertDevice): Promise<Device> {
    const [newDevice] = await db
      .insert(devices)
      .values(device)
      .returning();
    return newDevice;
  }

  async getDevicesByUserId(userId: string): Promise<DeviceWithStatus[]> {
    const userDevices = await db
      .select()
      .from(devices)
      .where(eq(devices.userId, userId))
      .orderBy(desc(devices.createdAt));

    // ดึงข้อมูล sensor ล่าสุดของแต่ละอุปกรณ์และคำนวณสถานะ
    const devicesWithStatus: DeviceWithStatus[] = [];
    for (const device of userDevices) {
      const latestSensorData = await this.getSensorDataByDevAddr(device.devAddr, 1);
      const lastSensorData = latestSensorData[0] || null;
      
      // คำนวณสถานะออนไลน์ (หากไม่มีข้อมูลใน 3 นาทีถือว่าออฟไลน์)
      const isOnline = lastSensorData ? 
        (Date.now() - new Date(lastSensorData.receivedAt).getTime()) < 3 * 60 * 1000 : false;
      
      devicesWithStatus.push({
        ...device,
        lastSensorData,
        isOnline,
        connectionStatus: isOnline ? 'online' as const : 'offline' as const,
      });
    }

    return devicesWithStatus;
  }

  async getDevice(id: number): Promise<Device | undefined> {
    const [device] = await db
      .select()
      .from(devices)
      .where(eq(devices.id, id));
    return device;
  }

  async getDeviceByDevAddr(devAddr: string): Promise<Device | undefined> {
    const [device] = await db
      .select()
      .from(devices)
      .where(eq(devices.devAddr, devAddr));
    return device;
  }

  async updateDevice(id: number, updates: UpdateDevice): Promise<Device | undefined> {
    const [updatedDevice] = await db
      .update(devices)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(devices.id, id))
      .returning();
    return updatedDevice;
  }

  async deleteDevice(id: number): Promise<void> {
    // หาข้อมูล device ก่อนลบ
    const device = await this.getDevice(id);
    if (!device) return;

    // ลบข้อมูลที่เกี่ยวข้องทั้งหมด
    // 1. ลบ sensor data
    await db.delete(sensorData).where(eq(sensorData.devAddr, device.devAddr));
    
    // 2. ลบ device หลัก
    await db.delete(devices).where(eq(devices.id, id));
  }

  async getDeviceStats(userId: string): Promise<{
    totalDevices: number;
    avgTemperature: number | null;
    avgHumidity: number | null;
  }> {
    const userDevices = await this.getDevicesByUserId(userId);
    
    const totalDevices = userDevices.length;
    
    const devicesWithTemp = userDevices.filter(d => d.lastSensorData?.temperature !== null);
    const devicesWithHumidity = userDevices.filter(d => d.lastSensorData?.humidity !== null);
    
    const avgTemperature = devicesWithTemp.length > 0
      ? devicesWithTemp.reduce((sum, d) => sum + Number(d.lastSensorData?.temperature || 0), 0) / devicesWithTemp.length
      : null;
    
    const avgHumidity = devicesWithHumidity.length > 0
      ? devicesWithHumidity.reduce((sum, d) => sum + Number(d.lastSensorData?.humidity || 0), 0) / devicesWithHumidity.length
      : null;
    
    return {
      totalDevices,
      avgTemperature,
      avgHumidity,
    };
  }

  // Sensor data operations
  async insertSensorData(data: InsertSensorData): Promise<SensorData> {
    const [newSensorData] = await db
      .insert(sensorData)
      .values(data)
      .returning();
    
    return newSensorData;
  }

  async getSensorDataByDevAddr(devAddr: string, limit: number = 100): Promise<SensorData[]> {
    return await db
      .select()
      .from(sensorData)
      .where(eq(sensorData.devAddr, devAddr))
      .orderBy(desc(sensorData.receivedAt))
      .limit(limit);
  }

  async getSensorDataByTimeRange(devAddr: string, hours: number): Promise<SensorData[]> {
    const timeThreshold = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    // ดึงข้อมูลทั้งหมดในช่วงเวลาที่กำหนด
    const allData = await db
      .select()
      .from(sensorData)
      .where(
        and(
          eq(sensorData.devAddr, devAddr),
          gte(sensorData.receivedAt, timeThreshold)
        )
      )
      .orderBy(desc(sensorData.receivedAt));

    // กำหนดช่วงเวลาการสุ่มข้อมูลตามช่วงเวลาที่เลือก
    let intervalMinutes: number;
    
    if (hours <= 1) {
      // 1 ชั่วโมง: ทุก 1 นาที
      intervalMinutes = 1;
    } else if (hours <= 6) {
      // 6 ชั่วโมง: ทุก 30 นาที
      intervalMinutes = 30;
    } else if (hours <= 24) {
      // 24 ชั่วโมง: ทุก 1 ชั่วโมง
      intervalMinutes = 60;
    } else if (hours <= 168) { // 7 วัน
      // 7 วัน: ทุก 1 วัน (1440 นาที)
      intervalMinutes = 1440;
    } else {
      // 30 วัน: ทุก 1 วัน (1440 นาที)
      intervalMinutes = 1440;
    }

    // หากข้อมูลน้อยกว่า 2 รายการ ให้ส่งคืนทั้งหมด
    if (allData.length <= 2) {
      return allData;
    }

    // สุ่มข้อมูลตามช่วงเวลาที่กำหนด
    const sampledData: SensorData[] = [];
    const intervalMs = intervalMinutes * 60 * 1000;
    
    // เรียงข้อมูลตามเวลาจากเก่าไปใหม่
    const sortedData = [...allData].reverse();
    
    if (sortedData.length > 0) {
      // เพิ่มข้อมูลแรก
      sampledData.push(sortedData[0]);
      let lastAddedTime = new Date(sortedData[0].receivedAt).getTime();
      
      // วนลูปเพื่อหาข้อมูลที่ห่างกันตามช่วงเวลาที่กำหนด
      for (let i = 1; i < sortedData.length; i++) {
        const currentTime = new Date(sortedData[i].receivedAt).getTime();
        
        if (currentTime - lastAddedTime >= intervalMs) {
          sampledData.push(sortedData[i]);
          lastAddedTime = currentTime;
        }
      }
      
      // เพิ่มข้อมูลล่าสุดเสมอ (หากยังไม่ได้เพิ่ม)
      const lastData = sortedData[sortedData.length - 1];
      if (sampledData[sampledData.length - 1].id !== lastData.id) {
        sampledData.push(lastData);
      }
    }

    // ส่งคืนข้อมูลที่เรียงจากใหม่ไปเก่า
    return sampledData.reverse();
  }

}

export const storage = new DatabaseStorage();
