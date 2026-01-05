-- Database Schema สำหรับ IoT Device Monitor (เวอร์ชันปัจจุบัน)
-- อัปเดตล่าสุด: 16 กรกฎาคม 2025
-- โครงสร้างเรียบง่ายใช้ sensor_data เป็นแหล่งข้อมูลหลัก

-- ลบตารางเก่าหากมี (ระวัง: จะลบข้อมูลทั้งหมด)
-- DROP TABLE IF EXISTS device_status CASCADE;
-- DROP TABLE IF EXISTS sensor_data CASCADE;
-- DROP TABLE IF EXISTS devices CASCADE;
-- DROP TABLE IF EXISTS users CASCADE;
-- DROP TABLE IF EXISTS sessions CASCADE;

-- 1. ตาราง sessions สำหรับจัดการ session ผู้ใช้
CREATE TABLE IF NOT EXISTS sessions (
    sid VARCHAR PRIMARY KEY,
    sess JSONB NOT NULL,
    expire TIMESTAMP NOT NULL
);

-- สร้าง index สำหรับ sessions
CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON sessions (expire);

-- 2. ตาราง users สำหรับข้อมูลผู้ใช้
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR PRIMARY KEY,
    email VARCHAR UNIQUE,
    first_name VARCHAR,
    last_name VARCHAR,
    profile_image_url VARCHAR,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. ตาราง devices สำหรับจัดการอุปกรณ์ IoT
CREATE TABLE IF NOT EXISTS devices (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR NOT NULL,
    dev_addr VARCHAR NOT NULL UNIQUE, -- Device Address ต้องไม่ซ้ำ
    network_key VARCHAR NOT NULL,
    app_key VARCHAR NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. ตาราง sensor_data สำหรับเก็บข้อมูลทั้งหมดจากอุปกรณ์
-- ตารางนี้เป็นแหล่งข้อมูลหลักสำหรับทั้งข้อมูล sensor และสถานะอุปกรณ์
CREATE TABLE IF NOT EXISTS sensor_data (
    id SERIAL PRIMARY KEY,
    dev_addr VARCHAR NOT NULL, -- Device Address สำหรับค้นหา (ไม่ต้อง FK)
    latitude DECIMAL(10, 8),   -- พิกัด GPS ละติจูด
    longitude DECIMAL(11, 8),  -- พิกัด GPS ลองติจูด
    temperature DECIMAL(5, 2), -- อุณหภูมิ (Celsius)
    humidity DECIMAL(5, 2),    -- ความชื้น (%)
    battery_level DECIMAL(5, 2), -- ระดับแบตเตอรี่ (%)
    signal_strength DECIMAL(5, 2), -- ความแรงสัญญาณ (dBm)
    raw_data JSONB,            -- ข้อมูลดิบทั้งหมดจากอุปกรณ์
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP -- เวลาที่ได้รับข้อมูล
);

-- สร้าง index สำหรับการค้นหาข้อมูลที่มีประสิทธิภาพ
CREATE INDEX IF NOT EXISTS idx_sensor_data_dev_addr ON sensor_data (dev_addr);
CREATE INDEX IF NOT EXISTS idx_sensor_data_received_at ON sensor_data (received_at DESC);
CREATE INDEX IF NOT EXISTS idx_sensor_data_dev_addr_time ON sensor_data (dev_addr, received_at DESC);

-- สร้าง index สำหรับตาราง devices
CREATE INDEX IF NOT EXISTS idx_devices_user_id ON devices (user_id);
CREATE INDEX IF NOT EXISTS idx_devices_dev_addr ON devices (dev_addr);

-- ตัวอย่างการเพิ่มผู้ใช้
-- INSERT INTO users (id, email, first_name, last_name) 
-- VALUES ('user-001', 'admin@iot-monitor.com', 'Admin', 'User')
-- ON CONFLICT (id) DO NOTHING;

-- ตัวอย่างการเพิ่มอุปกรณ์
-- INSERT INTO devices (user_id, name, dev_addr, network_key, app_key) 
-- VALUES (
--     'user-001', 
--     'Temperature Sensor 01', 
--     '0x260d647c', 
--     'a0a3f3a8edfa5cea77d67fdb503c482b', 
--     '2a18c0df761ed08ab0a84b2878c7d39f'
-- ) ON CONFLICT (dev_addr) DO NOTHING;

-- ตัวอย่างการเพิ่มข้อมูล sensor
-- INSERT INTO sensor_data (dev_addr, latitude, longitude, temperature, humidity) 
-- VALUES ('0x260d647c', 13.820182, 100.516182, 25.5, 65.2);

-- แสดงข้อมูลสรุป
SELECT 'IoT Device Monitor Database Schema Created Successfully!' AS status;

-- แสดงตารางทั้งหมด
SELECT table_name, 
       (SELECT count(*) FROM information_schema.columns WHERE table_name = t.table_name) as column_count
FROM information_schema.tables t 
WHERE table_schema = 'public' 
ORDER BY table_name;

-- แสดงจำนวนข้อมูลในแต่ละตาราง
-- SELECT 'users' as table_name, count(*) as record_count FROM users
-- UNION ALL
-- SELECT 'devices' as table_name, count(*) as record_count FROM devices
-- UNION ALL
-- SELECT 'sensor_data' as table_name, count(*) as record_count FROM sensor_data
-- UNION ALL
-- SELECT 'sessions' as table_name, count(*) as record_count FROM sessions;