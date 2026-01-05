import {
  pgTable,
  text,
  varchar,
  timestamp,
  jsonb,
  index,
  decimal,
  boolean,
  serial,
  integer,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const users = pgTable("users", {
  id: varchar("id").primaryKey().notNull(),
  username: varchar("username").unique(),
  password: varchar("password"),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  mapLockLatitude: decimal("map_lock_latitude", { precision: 10, scale: 8 }),
  mapLockLongitude: decimal("map_lock_longitude", { precision: 11, scale: 8 }),
  mapLockZoom: decimal("map_lock_zoom", { precision: 4, scale: 2 }),
  mapLockEnabled: boolean("map_lock_enabled").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Table สำหรับจัดการอุปกรณ์ (Device Management)
export const devices = pgTable("devices", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  name: varchar("name").notNull(),
  devAddr: varchar("dev_addr").notNull().unique(), // Device Address ต้องไม่ซ้ำ
  networkKey: varchar("network_key").notNull(),
  appKey: varchar("app_key").notNull(),
  isActive: boolean("is_active").default(true), // สถานะการใช้งาน
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Table เดียวสำหรับเก็บข้อมูล sensor และสถานะอุปกรณ์ (All-in-One Sensor Data)
export const sensorData = pgTable("sensor_data", {
  id: serial("id").primaryKey(),
  devAddr: varchar("dev_addr").notNull(), // Device Address เป็นตัวระบุหลัก
  latitude: decimal("latitude", { precision: 10, scale: 8 }),
  longitude: decimal("longitude", { precision: 11, scale: 8 }),
  temperature: decimal("temperature", { precision: 5, scale: 2 }),
  humidity: decimal("humidity", { precision: 5, scale: 2 }),
  batteryLevel: decimal("battery_level", { precision: 5, scale: 2 }),
  signalStrength: decimal("signal_strength", { precision: 5, scale: 2 }),
  rawData: jsonb("raw_data"), // ข้อมูลดิบทั้งหมดจากอุปกรณ์
  receivedAt: timestamp("received_at").defaultNow(),
});

export const insertDeviceSchema = createInsertSchema(devices).pick({
  name: true,
  devAddr: true,
  networkKey: true,
  appKey: true,
});

export const updateDeviceSchema = createInsertSchema(devices).pick({
  name: true,
  devAddr: true,
  networkKey: true,
  appKey: true,
  isActive: true,
});

export const insertSensorDataSchema = createInsertSchema(sensorData).pick({
  devAddr: true,
  latitude: true,
  longitude: true,
  temperature: true,
  humidity: true,
  batteryLevel: true,
  signalStrength: true,
  rawData: true,
});

export const updateUserSettingsSchema = createInsertSchema(users).pick({
  mapLockLatitude: true,
  mapLockLongitude: true,
  mapLockZoom: true,
  mapLockEnabled: true,
}).extend({
  mapLockLatitude: z.string().optional().transform(val => val ? parseFloat(val) : undefined),
  mapLockLongitude: z.string().optional().transform(val => val ? parseFloat(val) : undefined),
  mapLockZoom: z.string().optional().transform(val => val ? parseFloat(val) : undefined),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type Device = typeof devices.$inferSelect;
export type SensorData = typeof sensorData.$inferSelect;
export type InsertDevice = z.infer<typeof insertDeviceSchema> & { userId: string };
export type InsertSensorData = z.infer<typeof insertSensorDataSchema>;
export type UpdateDevice = z.infer<typeof updateDeviceSchema>;
export type UpdateUserSettings = z.infer<typeof updateUserSettingsSchema>;

// ความสัมพันธ์ระหว่างตาราง (Relations)
export const usersRelations = relations(users, ({ many }) => ({
  devices: many(devices),
}));

export const devicesRelations = relations(devices, ({ one, many }) => ({
  user: one(users, {
    fields: [devices.userId],
    references: [users.id],
  }),
  sensorData: many(sensorData),
}));

export const sensorDataRelations = relations(sensorData, ({ one }) => ({
  device: one(devices, {
    fields: [sensorData.devAddr],
    references: [devices.devAddr],
  }),
}));

// Type สำหรับ Device รวมกับข้อมูล Sensor ล่าสุด
export type DeviceWithStatus = Device & {
  lastSensorData?: SensorData;
  isOnline?: boolean;
  connectionStatus?: 'online' | 'offline';
};
