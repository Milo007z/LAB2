-- คำสั่งสร้างฐานข้อมูล IoT Device Monitor
-- เวอร์ชันเรียบง่าย

-- 1. ตาราง sessions (สำหรับ login)
CREATE TABLE sessions (
    sid VARCHAR PRIMARY KEY,
    sess JSONB NOT NULL,
    expire TIMESTAMP NOT NULL
);
CREATE INDEX "IDX_session_expire" ON sessions (expire);

-- 2. ตาราง users (ข้อมูลผู้ใช้)
CREATE TABLE users (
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

-- 3. ตาราง devices (อุปกรณ์ IoT)
CREATE TABLE devices (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR NOT NULL REFERENCES users(id),
    name VARCHAR NOT NULL,
    dev_addr VARCHAR NOT NULL UNIQUE,
    network_key VARCHAR NOT NULL,
    app_key VARCHAR NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. ตาราง sensor_data (ข้อมูลจากเซ็นเซอร์)
CREATE TABLE sensor_data (
    id SERIAL PRIMARY KEY,
    dev_addr VARCHAR NOT NULL,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    temperature DECIMAL(5, 2),
    humidity DECIMAL(5, 2),
    battery_level DECIMAL(5, 2),
    signal_strength DECIMAL(5, 2),
    raw_data JSONB,
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- สร้าง index เพื่อเพิ่มความเร็ว
CREATE INDEX idx_sensor_data_dev_addr ON sensor_data (dev_addr);
CREATE INDEX idx_sensor_data_received_at ON sensor_data (received_at DESC);
CREATE INDEX idx_devices_user_id ON devices (user_id);

-- เสร็จสิ้น
SELECT 'Database created successfully!' AS message;