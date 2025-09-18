# Elite Auto Spa Service App

## Overview

The Elite Auto Spa Service App is an internal staff management system for a car wash business. The application is designed to streamline operations by allowing staff to report issues, complete maintenance tasks, and track daily activities, while providing owners with comprehensive dashboard views and management capabilities.

The system supports two user roles: staff members who use tablets/phones to report issues and complete tasks, and owners who access full management features via web dashboards. The app includes weather integration for operational awareness and implements a comprehensive task management system with automated reporting.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **React with TypeScript**: Modern component-based UI using React 18+ with full TypeScript support
- **Vite Build System**: Fast development and optimized production builds
- **Tailwind CSS + shadcn/ui**: Utility-first styling with pre-built accessible component library
- **Wouter Routing**: Lightweight client-side routing solution
- **TanStack Query**: Server state management with caching, background updates, and error handling
- **React Hook Form + Zod**: Form management with runtime validation schemas

The frontend is organized into a clean component hierarchy with shared UI components, feature-specific components, and layout components. Forms are built with consistent validation patterns and error handling.

### Backend Architecture
- **Express.js Server**: RESTful API server with middleware-based architecture
- **TypeScript**: Full type safety across server codebase
- **Passport.js Authentication**: Session-based authentication with local strategy
- **File Upload Support**: Multer integration for handling report attachments
- **Session Management**: PostgreSQL-backed session storage for persistence

The server implements a clean separation between routing, authentication, business logic, and data access layers.

### Data Storage Solutions
- **PostgreSQL Database**: Primary data storage using Neon serverless PostgreSQL
- **Drizzle ORM**: Type-safe database access with schema-first approach
- **Connection Pooling**: Optimized database connections with error handling and reconnection logic
- **Migration System**: Schema versioning and database evolution support

The database schema supports:
- User management with role-based access (staff/owner)
- Flexible report system with typed content schemas
- Maintenance task tracking with completion timestamps
- Carwash code management with usage tracking
- Daily count records and customer feedback

### Authentication and Authorization
- **Role-Based Access Control**: Two-tier system (staff/owner) with appropriate permissions
- **Session-Based Authentication**: Secure server-side session management
- **Password Security**: Scrypt-based password hashing with salt
- **Protected Routes**: Client-side route protection with authentication checks

Staff users have limited access to reporting and maintenance features, while owners have full administrative access including user management, analytics, and system settings.

### Design Patterns
- **Repository Pattern**: Centralized data access through storage abstraction
- **Service Layer**: Business logic separation from controllers
- **Component Composition**: Reusable UI components with consistent interfaces
- **Schema Validation**: Runtime type checking with Zod schemas
- **Error Boundaries**: Graceful error handling at multiple application layers

## External Dependencies

### Core Infrastructure
- **Neon Database**: Serverless PostgreSQL hosting with WebSocket support
- **Session Storage**: PostgreSQL-backed session persistence using connect-pg-simple

### Weather Integration
- **OpenWeatherMap API**: Real-time weather data for operational awareness
- **Location-Specific**: Delta, BC coordinates (49.0851, -122.8968) for local weather conditions

### Development and Build Tools
- **Vite**: Development server and build tooling with HMR support
- **esbuild**: Fast TypeScript compilation and bundling for production
- **PostCSS**: CSS processing with Tailwind CSS integration

### UI and Styling
- **Radix UI Primitives**: Accessible headless UI components for complex interactions
- **Lucide Icons**: Comprehensive icon library for consistent visual elements
- **Date-fns**: Date manipulation and formatting utilities
- **Chart Libraries**: Recharts for data visualization and analytics dashboards

### Form and Validation
- **React Hook Form**: Performance-optimized form management
- **Hookform Resolvers**: Zod integration for form validation
- **Zod**: Runtime schema validation with TypeScript integration

The application is designed to be deployed on platforms supporting Node.js with PostgreSQL database access, with environment-based configuration for different deployment targets.