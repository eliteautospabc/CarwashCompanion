import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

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
    enum: ["pending", "completed"]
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
    enum: ["active", "used", "archived"]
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