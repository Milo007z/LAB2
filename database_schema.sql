-- Database Schema สำหรับ IoT Device Monitor
-- สร้างเมื่อ: 15 กรกฎาคม 2025

-- 1. ตาราง sessions สำหรับจัดการ session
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
    username VARCHAR UNIQUE,
    password VARCHAR,
    email VARCHAR UNIQUE,
    first_name VARCHAR,
    last_name VARCHAR,
    profile_image_url VARCHAR,
    map_lock_latitude DECIMAL(10, 8),
    map_lock_longitude DECIMAL(11, 8),
    map_lock_zoom DECIMAL(4, 2),
    map_lock_enabled BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. ตาราง devices สำหรับจัดการอุปกรณ์ IoT
CREATE TABLE IF NOT EXISTS devices (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR NOT NULL REFERENCES users(id),
    name VARCHAR NOT NULL,
    dev_addr VARCHAR NOT NULL UNIQUE, -- Device Address ต้องไม่ซ้ำ
    network_key VARCHAR NOT NULL,
    app_key VARCHAR NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. ตาราง device_status สำหรับเก็บสถานะล่าสุดของอุปกรณ์
CREATE TABLE IF NOT EXISTS device_status (
    id SERIAL PRIMARY KEY,
    device_id INTEGER REFERENCES devices(id),
    dev_addr VARCHAR NOT NULL REFERENCES devices(dev_addr),
    is_online BOOLEAN DEFAULT false,
    last_seen TIMESTAMP,
    last_latitude DECIMAL(10, 8),
    last_longitude DECIMAL(11, 8),
    last_temperature DECIMAL(5, 2),
    last_humidity DECIMAL(5, 2),
    last_battery_level DECIMAL(5, 2),
    last_signal_strength DECIMAL(5, 2),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- เพิ่ม unique constraint สำหรับ dev_addr เพื่อใช้ในการ upsert
-- หากมี constraint อยู่แล้วจะไม่เกิดข้อผิดพลาด
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'device_status_dev_addr_unique' 
        AND table_name = 'device_status'
    ) THEN
        ALTER TABLE device_status ADD CONSTRAINT device_status_dev_addr_unique UNIQUE (dev_addr);
    END IF;
END $$;

-- 5. ตาราง sensor_data สำหรับเก็บข้อมูลที่ส่งมาจากอุปกรณ์
CREATE TABLE IF NOT EXISTS sensor_data (
    id SERIAL PRIMARY KEY,
    device_id INTEGER REFERENCES devices(id),
    dev_addr VARCHAR NOT NULL, -- Device Address สำหรับค้นหา
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    temperature DECIMAL(5, 2),
    humidity DECIMAL(5, 2),
    battery_level DECIMAL(5, 2),
    signal_strength DECIMAL(5, 2),
    raw_data JSONB, -- ข้อมูลดิบทั้งหมดจากอุปกรณ์
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- สร้าง index สำหรับการค้นหาข้อมูล sensor ที่มีประสิทธิภาพ
CREATE INDEX IF NOT EXISTS idx_sensor_data_dev_addr ON sensor_data (dev_addr);
CREATE INDEX IF NOT EXISTS idx_sensor_data_received_at ON sensor_data (received_at DESC);
CREATE INDEX IF NOT EXISTS idx_device_status_dev_addr ON device_status (dev_addr);

-- สร้างผู้ใช้เริ่มต้น
INSERT INTO users (id, email, first_name, last_name, profile_image_url) 
VALUES ('default-user', 'user@example.com', 'Default', 'User', null)
ON CONFLICT (id) DO NOTHING;

-- แสดงข้อมูลสรุป
SELECT 'Database schema created successfully!' AS status;
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;