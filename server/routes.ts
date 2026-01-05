import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertDeviceSchema, updateDeviceSchema, updateUserSettingsSchema, insertSensorDataSchema } from "@shared/schema";
import { z } from "zod";
import session from "express-session";

// Registration schema
const registerSchema = z.object({
  username: z.string().min(3).max(20),
  password: z.string().min(6),
  email: z.string().email(),
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
});

// Login schema
const loginSchema = z.object({
  username: z.string(),
  password: z.string(),
});

// Default user ID for non-authenticated app
const DEFAULT_USER_ID = "default-user";

export async function registerRoutes(app: Express): Promise<Server> {
  // Configure session middleware
  app.use(session({
    secret: process.env.SESSION_SECRET || 'fallback-secret-for-dev',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false, // Set to true in production with HTTPS
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    },
  }));

  // Middleware to get current user from session only
  const getCurrentUserId = (req: any) => {
    return req.session?.userId;
  };

  // Middleware to require authentication
  const requireAuth = (req: any, res: any, next: any) => {
    if (!(req.session as any)?.userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    next();
  };
  // Initialize admin account if needed
  try {
    let adminUser = await storage.getUser(DEFAULT_USER_ID);
    if (!adminUser) {
      adminUser = await storage.upsertUser({
        id: DEFAULT_USER_ID,
        email: "admin@example.com",
        firstName: "Admin",
        lastName: "User",
        profileImageUrl: null,
      });
    }
  } catch (error) {
    console.error("Error creating admin user:", error);
  }

  // Auth routes
  app.get('/api/auth/user', async (req, res) => {
    try {
      // Check if user has valid session
      if (!(req.session as any)?.userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const userId = getCurrentUserId(req);
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Registration endpoint
  app.post('/api/auth/register', async (req, res) => {
    try {
      const validatedData = registerSchema.parse(req.body);
      
      // Check if username already exists
      const existingUser = await storage.getUserByUsername(validatedData.username);
      if (existingUser) {
        return res.status(400).json({ message: "Username already exists" });
      }

      // Check if email already exists
      const existingEmail = await storage.getUserByEmail(validatedData.email);
      if (existingEmail) {
        return res.status(400).json({ message: "Email already exists" });
      }

      // Create new user
      const newUser = await storage.createUser({
        id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        username: validatedData.username,
        password: validatedData.password, // In production, hash the password
        email: validatedData.email,
        firstName: validatedData.firstName,
        lastName: validatedData.lastName,
        profileImageUrl: null,
        mapLockLatitude: null,
        mapLockLongitude: null,
        mapLockZoom: null,
        mapLockEnabled: false,
      });

      // Set user session
      (req.session as any).userId = newUser.id;

      // Return user without password
      const { password, ...userWithoutPassword } = newUser;
      res.json({ user: userWithoutPassword, message: "Registration successful" });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid input data", errors: error.errors });
      }
      console.error("Registration error:", error);
      res.status(500).json({ message: "Registration failed" });
    }
  });

  // Login endpoint
  app.post('/api/auth/login', async (req, res) => {
    try {
      const validatedData = loginSchema.parse(req.body);
      
      // Check if it's the admin account
      if (validatedData.username === 'admin' && validatedData.password === 'password') {
        const adminUser = await storage.getUser(DEFAULT_USER_ID);
        (req.session as any).userId = DEFAULT_USER_ID;
        return res.json({ user: adminUser, message: "Login successful" });
      }

      // Check regular users
      const user = await storage.getUserByUsername(validatedData.username);
      if (!user || user.password !== validatedData.password) {
        return res.status(401).json({ message: "Invalid username or password" });
      }

      // Set user session
      (req.session as any).userId = user.id;

      // Return user without password
      const { password, ...userWithoutPassword } = user;
      res.json({ user: userWithoutPassword, message: "Login successful" });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid input data", errors: error.errors });
      }
      console.error("Login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  // Logout endpoint
  app.post('/api/auth/logout', (req, res) => {
    req.session?.destroy((err) => {
      if (err) {
        console.error("Session destruction error:", err);
        return res.status(500).json({ message: "Logout failed" });
      }
      res.json({ message: "Logout successful" });
    });
  });

  // User settings routes
  app.patch('/api/auth/user/settings', async (req, res) => {
    try {
      const settings = updateUserSettingsSchema.parse(req.body);
      const userId = getCurrentUserId(req);
      
      const updatedUser = await storage.updateUserSettings(userId, settings);
      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json(updatedUser);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid settings data", errors: error.errors });
      } else {
        console.error("Error updating user settings:", error);
        res.status(500).json({ message: "Failed to update settings" });
      }
    }
  });

  // Device routes
  app.get('/api/devices', requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req);
      const devices = await storage.getDevicesByUserId(userId);
      res.json(devices);
    } catch (error) {
      console.error("Error fetching devices:", error);
      res.status(500).json({ message: "Failed to fetch devices" });
    }
  });

  app.post('/api/devices', requireAuth, async (req, res) => {
    try {
      const deviceData = insertDeviceSchema.parse(req.body);
      const userId = getCurrentUserId(req);
      
      const device = await storage.createDevice({
        ...deviceData,
        userId: userId,
      });
      
      res.status(201).json(device);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid device data", errors: error.errors });
      } else {
        console.error("Error creating device:", error);
        res.status(500).json({ message: "Failed to create device" });
      }
    }
  });

  app.get('/api/devices/:id', requireAuth, async (req, res) => {
    try {
      const deviceId = parseInt(req.params.id);
      const userId = getCurrentUserId(req);
      
      const device = await storage.getDevice(deviceId);
      if (!device || device.userId !== userId) {
        return res.status(404).json({ message: "Device not found" });
      }
      
      res.json(device);
    } catch (error) {
      console.error("Error fetching device:", error);
      res.status(500).json({ message: "Failed to fetch device" });
    }
  });

  app.put('/api/devices/:id', requireAuth, async (req, res) => {
    try {
      const deviceId = parseInt(req.params.id);
      const updateData = updateDeviceSchema.parse(req.body);
      const userId = getCurrentUserId(req);
      
      const device = await storage.getDevice(deviceId);
      if (!device || device.userId !== userId) {
        return res.status(404).json({ message: "Device not found" });
      }
      
      const updatedDevice = await storage.updateDevice(deviceId, updateData);
      res.json(updatedDevice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid device data", errors: error.errors });
      } else {
        console.error("Error updating device:", error);
        res.status(500).json({ message: "Failed to update device" });
      }
    }
  });

  app.delete('/api/devices/:id', requireAuth, async (req, res) => {
    try {
      const deviceId = parseInt(req.params.id);
      const userId = getCurrentUserId(req);
      
      const device = await storage.getDevice(deviceId);
      if (!device || device.userId !== userId) {
        return res.status(404).json({ message: "Device not found" });
      }
      
      await storage.deleteDevice(deviceId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting device:", error);
      res.status(500).json({ message: "Failed to delete device" });
    }
  });

  app.get('/api/devices-stats', requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req);
      const stats = await storage.getDeviceStats(userId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching device stats:", error);
      res.status(500).json({ message: "Failed to fetch device stats" });
    }
  });

  // Sensor data endpoints
  // API สำหรับรับข้อมูลจากอุปกรณ์ IoT (เช่น จาก Chirpstack webhook)
  app.post('/api/sensor-data', async (req, res) => {
    try {
      const sensorData = insertSensorDataSchema.parse(req.body);
      
      const newSensorData = await storage.insertSensorData(sensorData);
      res.status(201).json(newSensorData);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid sensor data", errors: error.errors });
      } else {
        console.error("Error inserting sensor data:", error);
        res.status(500).json({ message: "Failed to insert sensor data" });
      }
    }
  });

  // API สำหรับดึงประวัติข้อมูล sensor ของอุปกรณ์
  app.get('/api/sensor-data/:devAddr', async (req, res) => {
    try {
      const { devAddr } = req.params;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
      
      const sensorData = await storage.getSensorDataByDevAddr(devAddr, limit);
      res.json(sensorData);
    } catch (error) {
      console.error("Error fetching sensor data:", error);
      res.status(500).json({ message: "Failed to fetch sensor data" });
    }
  });

  // API สำหรับดึงข้อมูล sensor data สำหรับกราฟ
  app.get('/api/sensor-data', requireAuth, async (req, res) => {
    try {
      const { devAddr, timeRange } = req.query;
      
      if (!devAddr) {
        return res.status(400).json({ message: "devAddr is required" });
      }

      // คำนวณช่วงเวลา
      let hours = 24; // default 24 hours
      switch (timeRange) {
        case '1h':
          hours = 1;
          break;
        case '6h':
          hours = 6;
          break;
        case '24h':
          hours = 24;
          break;
        case '7d':
          hours = 24 * 7;
          break;
        case '30d':
          hours = 24 * 30;
          break;
        default:
          hours = 24;
      }

      const sensorData = await storage.getSensorDataByTimeRange(devAddr as string, hours);
      res.json(sensorData);
    } catch (error) {
      console.error("Error fetching sensor data for chart:", error);
      res.status(500).json({ message: "Failed to fetch sensor data" });
    }
  });

  // API สำหรับดึงข้อมูลอุปกรณ์จาก dev_addr (รวมทั้งที่ register และไม่ register)
  app.get('/api/device-info/:devAddr', async (req, res) => {
    try {
      const { devAddr } = req.params;
      
      // ดึงข้อมูล sensor ล่าสุดจาก dev_addr
      const sensorData = await storage.getSensorDataByDevAddr(devAddr, 1);
      const lastData = sensorData[0];
      
      if (!lastData) {
        return res.status(404).json({ message: "No data found for this device address" });
      }

      // คำนวณสถานะออนไลน์
      const isOnline = (Date.now() - new Date(lastData.receivedAt || Date.now()).getTime()) < 3 * 60 * 1000;

      // ดูว่ามี device ที่ register แล้วหรือไม่
      const registeredDevice = await storage.getDeviceByDevAddr(devAddr);

      const deviceInfo = {
        devAddr,
        isRegistered: !!registeredDevice,
        device: registeredDevice || null,
        lastSensorData: lastData,
        isOnline,
        connectionStatus: isOnline ? 'online' : 'offline',
        allSensorData: await storage.getSensorDataByDevAddr(devAddr, 50) // ข้อมูล 50 รายการล่าสุด
      };

      res.json(deviceInfo);
    } catch (error) {
      console.error("Error fetching device data:", error);
      res.status(500).json({ message: "Failed to fetch device data" });
    }
  });

  // Chirpstack integration endpoint (placeholder for actual integration)
  app.post('/api/devices/:id/update-data', async (req, res) => {
    try {
      const deviceId = parseInt(req.params.id);
      const { temperature, humidity, latitude, longitude } = req.body;
      const userId = getCurrentUserId(req);
      
      const device = await storage.getDevice(deviceId);
      if (!device || device.userId !== userId) {
        return res.status(404).json({ message: "Device not found" });
      }
      
      const updatedDevice = await storage.updateDevice(deviceId, {
        name: device.name,
        devAddr: device.devAddr,
        networkKey: device.networkKey,
        appKey: device.appKey,
        isActive: true,
      });
      
      res.json(updatedDevice);
    } catch (error) {
      console.error("Error updating device data:", error);
      res.status(500).json({ message: "Failed to update device data" });
    }
  });

  // Demo endpoint to simulate device data for testing
  app.post('/api/devices/:id/simulate-data', async (req, res) => {
    try {
      const deviceId = parseInt(req.params.id);
      const userId = getCurrentUserId(req);
      
      const device = await storage.getDevice(deviceId);
      if (!device || device.userId !== userId) {
        return res.status(404).json({ message: "Device not found" });
      }

      // Generate random but realistic sensor data
      const temperature = parseFloat((Math.random() * 30 + 15).toFixed(2)); // 15-45°C
      const humidity = parseFloat((Math.random() * 40 + 30).toFixed(2));    // 30-70%
      const batteryLevel = parseFloat((Math.random() * 50 + 50).toFixed(2)); // 50-100%
      const signalStrength = parseFloat((Math.random() * 40 - 70).toFixed(2)); // -70 to -30 dBm
      
      // Generate random GPS coordinates around Bangkok, Thailand
      const baseLocation = { lat: 13.7563, lng: 100.5018 }; // Bangkok
      const latitude = parseFloat((baseLocation.lat + (Math.random() - 0.5) * 0.1).toFixed(8));
      const longitude = parseFloat((baseLocation.lng + (Math.random() - 0.5) * 0.1).toFixed(8));
      
      // 1. เพิ่มข้อมูลใน sensor_data table
      await storage.insertSensorData({
        devAddr: device.devAddr,
        latitude: latitude.toString(),
        longitude: longitude.toString(),
        temperature: temperature.toString(),
        humidity: humidity.toString(),
        batteryLevel: batteryLevel.toString(),
        signalStrength: signalStrength.toString(),
        rawData: { simulated: true, timestamp: new Date().toISOString() }
      });

      res.json({ 
        message: "Sample data generated successfully",
        data: {
          devAddr: device.devAddr,
          temperature,
          humidity,
          latitude,
          longitude,
          batteryLevel,
          signalStrength
        },
        simulated: true 
      });
    } catch (error) {
      console.error("Error simulating device data:", error);
      res.status(500).json({ message: "Failed to simulate device data" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
