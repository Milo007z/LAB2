# IoT Device Monitor - Replit Application

## Overview

This is a full-stack IoT device monitoring application built with React frontend and Express backend. The application allows users to monitor Chirpstack IoT devices with real-time GPS tracking, temperature, and humidity data. It features a modern dashboard interface for device management without authentication (single-user app).

## System Architecture

### Monorepo Structure
- **Frontend**: React application with TypeScript located in `/client`
- **Backend**: Express.js server with TypeScript located in `/server` 
- **Shared**: Common schemas and types in `/shared`
- **Database**: PostgreSQL with Drizzle ORM for database operations

### Technology Stack
- **Frontend**: React 18, TypeScript, Vite, TailwindCSS, shadcn/ui components
- **Backend**: Express.js, TypeScript, Node.js
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: None (simplified single-user app)
- **State Management**: TanStack Query (React Query)
- **Styling**: TailwindCSS with CSS variables for theming
- **Build Tools**: Vite for frontend, esbuild for backend

## Key Components

### Frontend Architecture
- **Component Library**: shadcn/ui components with Radix UI primitives
- **Routing**: Wouter for client-side routing
- **State Management**: TanStack Query for server state management
- **Forms**: React Hook Form with Zod validation
- **Styling**: TailwindCSS with "new-york" design system
- **Layout**: Responsive design with mobile-first approach

### Backend Architecture
- **API Structure**: RESTful API with Express.js
- **Database Layer**: Drizzle ORM with type-safe queries
- **Authentication**: Session-based authentication with Express Session
- **User Management**: Multi-user system with registration/login/logout
- **Data Separation**: Each user sees only their own devices and data
- **Middleware**: Request logging, error handling, and session management

### Database Schema
- **Users Table**: Multi-user system with authentication and profile management
- **Devices Table**: IoT device registration and configuration
- **Sensor Data Table**: All IoT sensor data with GPS coordinates, temperature, humidity, battery and signal data
- **Sessions Table**: Session management for user authentication

## Data Flow

1. **Single User Access**: Direct access to dashboard without authentication
2. **Device Management**: CRUD operations for IoT devices with validation
3. **Sensor Data Ingestion**: Real-time sensor data storage with automatic device status updates
4. **GPS Mapping**: Interactive OpenStreetMap integration using coordinates from sensor data
5. **Data Visualization**: Dashboard displays data from both device_status (current) and sensor_data (historical) tables
6. **API Communication**: Type-safe API calls with error handling and retry logic

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL connection for Neon database
- **drizzle-orm**: Type-safe database ORM
- **@tanstack/react-query**: Server state management
- **passport**: Authentication middleware
- **express-session**: Session management

### UI Dependencies
- **@radix-ui/***: Primitive UI components
- **lucide-react**: Icon library
- **tailwindcss**: Utility-first CSS framework
- **react-hook-form**: Form handling
- **zod**: Schema validation

### Mapping Dependencies
- **leaflet**: Open-source interactive maps library
- **react-leaflet**: React components for Leaflet maps
- **@types/leaflet**: TypeScript definitions for Leaflet

### Development Dependencies
- **vite**: Frontend build tool
- **typescript**: Type checking
- **tsx**: TypeScript execution for development

## Deployment Strategy

### Development
- Frontend served via Vite dev server with HMR
- Backend runs with tsx for TypeScript execution
- Database migrations handled via Drizzle Kit

### Production
- Frontend built to static assets in `/dist/public`
- Backend bundled with esbuild to `/dist/index.js`
- Static assets served by Express in production
- Environment variables required: `DATABASE_URL`, `SESSION_SECRET`, `REPL_ID`

### Build Process
1. `npm run build`: Builds both frontend (Vite) and backend (esbuild)
2. `npm start`: Runs production server
3. `npm run db:push`: Applies database schema changes

## Changelog

```
Changelog:
- June 29, 2025. Initial setup with Replit Auth
- June 29, 2025. Removed Replit Auth system - converted to single-user app without authentication
- July 16, 2025. Updated data architecture to use sensor_data table as primary data source
- July 16, 2025. Device components and map interface now pull data from sensor_data table
- July 16, 2025. Enhanced device cards with latest sensor data display including battery and signal strength
- July 16, 2025. Implemented free-positioning resizable device cards with collision detection
- July 16, 2025. Added drag-and-drop functionality with automatic collision avoidance system
- July 16, 2025. Added connection status system - shows "offline" if no data received within 10 minutes
- July 16, 2025. Enhanced device cards with push-away system for collision handling
- July 16, 2025. Connection status displayed next to device name with color indicators
- July 16, 2025. Changed connection timeout from 10 minutes to 3 minutes for faster status updates
- July 16, 2025. Added real-time data refresh every 5 seconds for automatic device updates
- July 16, 2025. Enhanced map page with grouped device markers for overlapping locations
- July 16, 2025. Multiple devices at same location now show in single popup with all device details
- July 16, 2025. Implemented proper multi-user authentication system with session-based user separation
- July 16, 2025. Each user now sees only their own devices - complete data isolation between users
- July 16, 2025. Added user registration/login system with proper logout functionality
- July 16, 2025. Fixed apiRequest function signature for consistent API calls across frontend
- July 16, 2025. Fixed all API call signatures across frontend components - device adding/editing/deleting now works properly
- July 16, 2025. Simplified database architecture from 3 tables to 1 table - removed device_status table
- July 16, 2025. All device status and sensor data now stored in single sensor_data table for better performance
- July 16, 2025. Updated storage layer to use dev_addr as primary identifier instead of device_id references
- July 16, 2025. Successfully migrated to single-table architecture - system now retrieves device data using dev_addr
- July 16, 2025. Frontend components updated to use lastSensorData instead of device.status properties
- July 16, 2025. Fixed device collision system - new devices no longer overlap with existing ones
- July 16, 2025. Verified complete system functionality with live sensor data insertion and retrieval
- July 21, 2025. Enhanced device card resizing - increased max height to 500px for better expandability
- July 21, 2025. Added enhanced resize handles with visual feedback for improved user experience
- July 21, 2025. Removed resize indicator button at user request - cards now resize via edge handles only
- July 21, 2025. Implemented multi-device chart selection with checkbox interface for comparing multiple devices
- July 21, 2025. Added "เพิ่มลงหน้าอุปกรณ์" button to save charts as persistent widgets on device page
- July 21, 2025. Enhanced chart system to support multiple device data comparison in single graphs with different colors
- July 21, 2025. Added Chart Widget functionality - users can save multiple device charts as widgets that persist on device page
- July 21, 2025. Improved Chart Widget system: intelligent positioning to avoid device overlap, chart type selection (temperature/humidity), auto-close dialog after widget creation
- July 21, 2025. Chart Widgets now display as floating elements in device page with collision avoidance and single chart type per widget
- July 21, 2025. Enhanced Chart Widgets: made them draggable and resizable like device cards, added edit functionality to modify devices/settings, fixed chart rendering for multiple devices
- July 21, 2025. Improved Chart Widget system: larger default size (600x450), localStorage persistence to survive logout/login, proper drag/resize functionality
- July 21, 2025. Enhanced Device Cards: auto-resize based on view mode - text mode uses smaller size (280x220), gauge mode uses larger size (350x280), view mode changes not saved
- July 21, 2025. Improved collision detection system: devices automatically move aside when other devices change size (mode switching), enhanced grid arrangement with proper spacing, collision detection now uses actual device sizes
- July 21, 2025. Grid arrangement: "จัดเรียงแถว" button arranges device cards in organized rows with proper spacing based on device sizes
- July 21, 2025. Fixed device view mode persistence: view modes (text/gauge) and corresponding sizes now persist in localStorage across refresh and logout/login
- July 21, 2025. Fixed device size saving when changing modes: mode changes and manual resizing now properly save to localStorage
- July 21, 2025. Enhanced collision detection system: uses actual device sizes instead of fixed dimensions, prevents device overlapping on load
- July 21, 2025. Improved Chart Widget resize functionality: single corner resize handle (bottom-right), expanded size range (200x150 to 1600x1200), responsive chart scaling
- July 21, 2025. Enhanced Chart Widget data refresh: synchronized with device data refresh interval (5 seconds) for real-time updates
- July 21, 2025. Adjusted Chart Widget default size: reduced from 600x450 to 300x200 for smaller initial footprint
- July 21, 2025. Improved Chart Widget resize mechanism: replaced ResizableBox with custom mouse tracking for smooth resize following mouse movement
- July 21, 2025. Added Map Widget functionality: users can create draggable/resizable map widgets showing device locations with real-time data popups
```

## User Preferences

```
Preferred communication style: Simple, everyday language.
```