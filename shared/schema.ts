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
  carwashCodeNeeded: z.enum(["Yes", "No"]),
  carwashCode: z.string().optional(),
  carwashCodeType: z.enum([
    "Ultimate Carwash Code",
    "Deluxe Carwash Code",
    "Basic Carwash Code"
  ]).optional(),
});

// Define other report content schemas
export const problemsReportContentSchema = z.object({
  carwash: z.string(),
  description: z.string(),
  shutdown: z.boolean(),
  fullCarwash: z.boolean(),
  customerName: z.string(),
  customerPhone: z.string(),
  customerEmail: z.string(),
  needsCode: z.boolean(),
  codeType: z.string(),
});

export const selfServeReportContentSchema = z.object({
  serviceType: z.string(),
  stallNumber: z.string(),
  description: z.string(),
  shutdown: z.boolean(),
  moneyLost: z.boolean(),
  customerName: z.string(),
  customerPhone: z.string(),
  customerEmail: z.string(),
  moneyAmount: z.number(),
  needsCode: z.boolean(),
  codeType: z.string(),
});

export const repairsReportContentSchema = z.object({
  itemType: z.string(),
  stallNumber: z.string().optional(),
  description: z.string(),
});

// Define the report content discriminated union
export const reportContentSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('rewash'), content: rewashReportContentSchema }),
  z.object({ type: z.literal('problems'), content: problemsReportContentSchema }),
  z.object({ type: z.literal('self-serve'), content: selfServeReportContentSchema }),
  z.object({ type: z.literal('repairs'), content: repairsReportContentSchema }),
]);

export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  type: text("type", { 
    enum: ["rewash", "problems", "self-serve", "repairs"] 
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
    enum: ["daily", "weekly", "monthly"] 
  }).notNull(),
  weatherDependency: text("weather_dependency", {
    enum: ["rainy", "not_rainy", "anytime"]
  }).notNull().default("anytime"),
  order: integer("order").notNull(),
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
  expiresAt: timestamp("expires_at"),
});

// Create insert schemas
export const insertUserSchema = createInsertSchema(users);
export const insertReportSchema = createInsertSchema(reports).extend({
  content: z.union([
    rewashReportContentSchema,
    problemsReportContentSchema,
    selfServeReportContentSchema,
    repairsReportContentSchema
  ])
});
export const insertTaskSchema = createInsertSchema(maintenanceTasks);
export const insertCodeSchema = createInsertSchema(carwashCodes);

// Export types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Report = typeof reports.$inferSelect;
export type InsertReport = z.infer<typeof insertReportSchema>;
export type MaintenanceTask = typeof maintenanceTasks.$inferSelect;
export type InsertMaintenanceTask = z.infer<typeof insertTaskSchema>;
export type CarwashCode = typeof carwashCodes.$inferSelect;
export type InsertCarwashCode = z.infer<typeof insertCodeSchema>;
export type RewashReportContent = z.infer<typeof rewashReportContentSchema>;
export type ReportContent = z.infer<typeof reportContentSchema>;