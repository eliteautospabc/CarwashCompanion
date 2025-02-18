import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role", { enum: ["staff", "owner"] }).notNull().default("staff"),
});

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

export const insertUserSchema = createInsertSchema(users);
export const insertReportSchema = createInsertSchema(reports);
export const insertTaskSchema = createInsertSchema(maintenanceTasks);
export const insertCodeSchema = createInsertSchema(carwashCodes);

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Report = typeof reports.$inferSelect;
export type InsertReport = z.infer<typeof insertReportSchema>;
export type MaintenanceTask = typeof maintenanceTasks.$inferSelect;
export type InsertMaintenanceTask = z.infer<typeof insertTaskSchema>;
export type CarwashCode = typeof carwashCodes.$inferSelect;
export type InsertCarwashCode = z.infer<typeof insertCodeSchema>;
