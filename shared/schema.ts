import { pgTable, text, serial, integer, boolean, timestamp, jsonb, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { numeric } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role", { enum: ["staff", "owner"] }).notNull().default("staff"),
});

// Define the rewash report content schema
export const rewashReportContentSchema = z.object({
  carwashType: z.enum(["TouchLess", "Feather-Touch"]),
  problemType: z.enum([
    "Car did not come clean",
    "Malfunction in carwash",
    "Previous carwash issue",
    "Other"
  ]),
  problemDescription: z.string(),
  carwashPurchased: z.enum([
    "Ultimate Carwash",
    "Deluxe Carwash",
    "Basic Carwash"
  ]),
  purchaseDate: z.string(),
  receiptValidated: z.enum(["Yes", "No", "Not Applicable"]),
  customerName: z.string(),
  customerContact: z.string(),
  carwashCodeNeeded: z.boolean(),
  carwashCode: z.string().optional(),
  carwashCodeType: z.enum([
    "Ultimate Carwash Code",
    "Deluxe Carwash Code",
    "Basic Carwash Code"
  ]).optional(),
});

// Update the self-serve report content schema to support multiple stall numbers
export const selfServeReportContentSchema = z.object({
  serviceType: z.enum(["self-serve", "vacuum", "electric-charger"]),
  stallNumber: z.string().optional(), // Keep for backward compatibility
  stallNumbers: z.array(z.string()).optional(), // Add new field for multiple stalls
  description: z.string(),
  shutdown: z.boolean(),
  moneyLost: z.boolean(),
  customerName: z.string().optional(),
  customerContact: z.string().optional(),
  moneyAmount: z.number().optional(),
  carwashCodeNeeded: z.boolean().optional(),
  carwashCode: z.string().optional(),
  carwashCodeType: z.enum([
    "Ultimate Carwash Code",
    "Deluxe Carwash Code",
    "Basic Carwash Code"
  ]).optional(),
  reportedBy: z.string(),
  reportDate: z.string(),
  reportTime: z.string(),
});

// Add repairs report content schema
export const repairsReportContentSchema = z.object({
  type: z.literal("repairs"),
  itemType: z.enum([
    "touchless",
    "feather-touch",
    "self-serve",
    "vacuum",
    "equipment",
    "vending",
    "electric-charger",
    "other"
  ]),
  stallNumbers: z.array(z.string()).optional(),
  description: z.string().min(1, "Description is required"),
  priority: z.enum(["high", "medium", "low"]),
  shutdown: z.boolean(),
  status: z.enum(["reported", "in_progress", "completed"]).default("reported"),
  estimatedCost: z.number().optional(),
  reportedBy: z.string(),
  reportDate: z.string(),
  reportTime: z.string(),
});

export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  type: text("type", {
    enum: ["rewash", "self-serve", "repairs"]
  }).notNull(),
  userId: integer("user_id").notNull(),
  dateTime: timestamp("date_time").notNull().defaultNow(),
  content: jsonb("content").notNull(),
  images: text("images").array(),
  temperature: integer("temperature"),
  status: text("status", {
    enum: ["pending", "completed", "archived"]
  }).notNull().default("pending"),
});

export const maintenanceTasks = pgTable("maintenance_tasks", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  frequency: text("frequency", {
    enum: ["morning", "evening", "weekly", "monthly"]
  }).notNull(),
  category: text("category", {
    enum: ["Re-Wash", "Self-Serve/Vacuum", "Repairs", "Maintenance", "Special Jobs"]
  }).notNull(),
  weatherDependency: text("weather_dependency", {
    enum: ["rainy", "not_rainy", "temperature_above_5", "anytime"]
  }).notNull().default("anytime"),
  priority: integer("priority").default(0),
  order: integer("order").notNull(),
  taskInformation: text("task_information"),
  notes: text("notes"),
  completedAt: timestamp("completed_at"),
  completedBy: integer("completed_by").references(() => users.id),
  lastCompletedAt: timestamp("last_completed_at"),
  lastResetAt: timestamp("last_reset_at").notNull(),
  isOverdue: boolean("is_overdue").default(false),
});

// Add new schema for daily summary reports
export const maintenanceReports = pgTable("maintenance_reports", {
  id: serial("id").primaryKey(),
  date: timestamp("date").notNull(),
  totalTasks: integer("total_tasks").notNull(),
  completedTasks: integer("completed_tasks").notNull(),
  incompleteTasks: integer("incomplete_tasks").notNull(),
  weatherCondition: text("weather_condition"),
  generatedAt: timestamp("generated_at").notNull().defaultNow(),
  taskDetails: jsonb("task_details").notNull(),
});

export const carwashCodes = pgTable("carwash_codes", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  type: text("type", {
    enum: ["ultimate", "deluxe", "basic"]
  }).notNull(),
  status: text("status", {
    enum: ["active", "used", "expired", "archived"]
  }).notNull().default("active"),
  usedAt: timestamp("used_at"),
  expiresAt: timestamp("expires_at").notNull(),
  usedByReportId: integer("used_by_report_id"),
  batchId: text("batch_id"),
});

// Add new schema for bulk code creation
export const bulkCodeInsertSchema = z.object({
  codes: z.array(z.string().length(5)),
  type: z.enum(["ultimate", "deluxe", "basic"]),
  expiresAt: z.string(),
});

// Add new table definitions after the existing ones
export const dailyCounts = pgTable("daily_counts", {
  id: serial("id").primaryKey(),
  countDate: timestamp("count_date").notNull().defaultNow(),
  countTime: timestamp("count_time").notNull().defaultNow(),
  userId: integer("user_id").notNull().references(() => users.id),
  floatEndDollars: numeric("float_end_dollars").notNull(),
  floatEndTwoDollars: numeric("float_end_two_dollars").notNull(),
  atmAmount: numeric("atm_amount").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Smart Scheduling System tables
export const scheduleRecommendations = pgTable("schedule_recommendations", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").notNull().references(() => maintenanceTasks.id),
  recommendedTime: timestamp("recommended_time").notNull(),
  priority: text("priority", {
    enum: ["urgent", "high", "medium", "low"]
  }).notNull(),
  reason: text("reason").notNull(),
  weatherCondition: text("weather_condition"),
  temperature: integer("temperature"),
  isCompleted: boolean("is_completed").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const scheduleOptimizations = pgTable("schedule_optimizations", {
  id: serial("id").primaryKey(),
  date: timestamp("date").notNull().defaultNow(),
  suggestedSequence: integer("suggested_sequence").array().notNull(), // Array of task IDs
  estimatedDuration: integer("estimated_duration").notNull(), // in minutes
  weatherSuitability: text("weather_suitability", {
    enum: ["optimal", "good", "poor", "unsuitable"]
  }).notNull(),
  recommendations: text("recommendations").array().notNull(),
  actualDuration: integer("actual_duration"), // Filled after completion
  efficiencyRating: integer("efficiency_rating"), // 1-10 scale
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const customerFeedback = pgTable("customer_feedback", {
  id: serial("id").primaryKey(),
  feedback: text("feedback").notNull(),
  customerName: text("customer_name"),
  customerContact: text("customer_contact"),
  userId: integer("user_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Create insert schemas
export const insertUserSchema = createInsertSchema(users);
export const insertReportSchema = createInsertSchema(reports).extend({
  dateTime: z.string().or(z.date()),
  images: z.array(z.any()),
  content: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("rewash"),
      carwashType: z.enum(["TouchLess", "Feather-Touch"]),
      problemType: z.enum([
        "Car did not come clean",
        "Malfunction in carwash",
        "Previous carwash issue",
        "Other"
      ]),
      problemDescription: z.string(),
      carwashPurchased: z.enum([
        "Ultimate Carwash",
        "Deluxe Carwash",
        "Basic Carwash"
      ]),
      purchaseDate: z.string(),
      receiptValidated: z.enum(["Yes", "No", "Not Applicable"]),
      customerName: z.string(),
      customerContact: z.string(),
      carwashCodeNeeded: z.boolean(),
      carwashCode: z.string().optional(),
      carwashCodeType: z.enum([
        "Ultimate Carwash Code",
        "Deluxe Carwash Code",
        "Basic Carwash Code"
      ]).optional(),
      reportedBy: z.string(),
      reportDate: z.string(),
      reportTime: z.string(),
    }),
    z.object({
      type: z.literal("self-serve"),
      ...selfServeReportContentSchema.shape
    }),
    z.object({
      type: z.literal("repairs"),
      ...repairsReportContentSchema.shape
    })
  ])
});
export const insertTaskSchema = createInsertSchema(maintenanceTasks).extend({
  completedAt: z.string().optional(),
  lastCompletedAt: z.string().optional(),
  lastResetAt: z.string().optional(),
  isOverdue: z.boolean().optional(),
  priority: z.number().optional(),
  taskInformation: z.string().optional(),
});
export const insertCarwashCodeSchema = createInsertSchema(carwashCodes).extend({
  expiresAt: z.string(),
});
export const insertMaintenanceReportSchema = createInsertSchema(maintenanceReports);

// Add insert schemas
export const insertDailyCountSchema = createInsertSchema(dailyCounts).extend({
  countDate: z.string().or(z.date()),
  countTime: z.string().or(z.date()),
  floatEndDollars: z.number(),
  floatEndTwoDollars: z.number(),
  atmAmount: z.number(),
});

export const insertCustomerFeedbackSchema = createInsertSchema(customerFeedback);

// Export types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Report = typeof reports.$inferSelect;
export type InsertReport = z.infer<typeof insertReportSchema>;
export type MaintenanceTask = typeof maintenanceTasks.$inferSelect;
export type InsertMaintenanceTask = z.infer<typeof insertTaskSchema>;
export type CarwashCode = typeof carwashCodes.$inferSelect;
export type InsertCarwashCode = z.infer<typeof insertCarwashCodeSchema>;
export type RewashReportContent = z.infer<typeof rewashReportContentSchema>;
export type BulkCodeInsert = z.infer<typeof bulkCodeInsertSchema>;
export type SelfServeReportContent = z.infer<typeof selfServeReportContentSchema>;
export type RepairsReportContent = z.infer<typeof repairsReportContentSchema>;
export type MaintenanceReport = typeof maintenanceReports.$inferSelect;
export type InsertMaintenanceReport = z.infer<typeof insertMaintenanceReportSchema>;

// Add to export types
export type DailyCount = typeof dailyCounts.$inferSelect;
export type InsertDailyCount = z.infer<typeof insertDailyCountSchema>;
export type CustomerFeedback = typeof customerFeedback.$inferSelect;
export type InsertCustomerFeedback = z.infer<typeof insertCustomerFeedbackSchema>;

// Export scheduling types
export const insertScheduleRecommendationSchema = createInsertSchema(scheduleRecommendations);
export const insertScheduleOptimizationSchema = createInsertSchema(scheduleOptimizations);
export type SelectScheduleRecommendation = typeof scheduleRecommendations.$inferSelect;
export type InsertScheduleRecommendation = z.infer<typeof insertScheduleRecommendationSchema>;
export type SelectScheduleOptimization = typeof scheduleOptimizations.$inferSelect;
export type InsertScheduleOptimization = z.infer<typeof insertScheduleOptimizationSchema>;

// Real-time Notifications System
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  type: varchar("type", { length: 50 }).notNull(), // urgent, maintenance, feedback, system, etc.
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message").notNull(),
  data: jsonb("data"), // Additional structured data for the notification
  priority: varchar("priority", { length: 20 }).default("normal").notNull(), // urgent, high, normal, low
  isRead: boolean("is_read").default(false).notNull(),
  isArchived: boolean("is_archived").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  readAt: timestamp("read_at"),
  expiresAt: timestamp("expires_at"), // Optional expiration for notifications
});

export const notificationSettings = pgTable("notification_settings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull().unique(),
  urgentIssues: boolean("urgent_issues").default(true).notNull(),
  maintenanceAlerts: boolean("maintenance_alerts").default(true).notNull(),
  feedbackAlerts: boolean("feedback_alerts").default(true).notNull(),
  systemUpdates: boolean("system_updates").default(true).notNull(),
  emailNotifications: boolean("email_notifications").default(false).notNull(),
  pushNotifications: boolean("push_notifications").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Notification schemas
export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

export const insertNotificationSettingsSchema = createInsertSchema(notificationSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Notification types
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type NotificationSettings = typeof notificationSettings.$inferSelect;
export type InsertNotificationSettings = z.infer<typeof insertNotificationSettingsSchema>;