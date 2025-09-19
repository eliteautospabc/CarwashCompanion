import {
  users,
  reports,
  maintenanceTasks,
  maintenanceReports,
  carwashCodes,
  scheduleRecommendations,
  scheduleOptimizations,
  dailyCounts,
  customerFeedback,
  notifications,
  notificationSettings,
  type User,
  type InsertUser,
  type Report,
  type InsertReport,
  type MaintenanceTask,
  type InsertMaintenanceTask,
  type CarwashCode,
  type InsertCarwashCode,
  type MaintenanceReport,
  type DailyCount,
  type InsertDailyCount,
  type CustomerFeedback,
  type InsertCustomerFeedback,
  type SelectScheduleRecommendation,
  type InsertScheduleRecommendation,
  type SelectScheduleOptimization,
  type InsertScheduleOptimization,
  type Notification,
  type InsertNotification,
  type NotificationSettings,
  type InsertNotificationSettings,
} from "@shared/schema";
import { db } from "./db";
import { eq, sql } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const PostgresSessionStore = connectPg(session);

// Define the storage interface
interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getUsers(): Promise<User[]>;
  updateUser(id: number, data: Partial<Omit<User, "id">>): Promise<User>;
  deleteUser(id: number): Promise<void>;
  createReport(report: InsertReport): Promise<Report>;
  getReports(): Promise<Report[]>;
  getReportById(id: number): Promise<Report | undefined>;
  updateReportStatus(id: number, status: "pending" | "completed" | "archived"): Promise<void>;
  archiveReport(id: number): Promise<void>;
  deleteReport(id: number): Promise<void>;
  createTask(task: InsertMaintenanceTask): Promise<MaintenanceTask>;
  getTasks(): Promise<MaintenanceTask[]>;
  updateTask(id: number, data: Partial<Omit<MaintenanceTask, "id">>): Promise<MaintenanceTask>;
  completeTask(id: number, userId: number): Promise<MaintenanceTask>;
  uncompleteTask(id: number): Promise<MaintenanceTask>;
  // Smart Scheduling System methods
  createScheduleRecommendation(recommendation: InsertScheduleRecommendation): Promise<SelectScheduleRecommendation>;
  getScheduleRecommendations(): Promise<SelectScheduleRecommendation[]>;
  createScheduleOptimization(optimization: InsertScheduleOptimization): Promise<SelectScheduleOptimization>;
  getScheduleOptimizations(): Promise<SelectScheduleOptimization[]>;
  // Real-time Notifications System methods
  createNotification(notification: InsertNotification): Promise<Notification>;
  getNotifications(userId: number, limit?: number, includeRead?: boolean): Promise<Notification[]>;
  getUnreadNotificationsCount(userId: number): Promise<number>;
  markNotificationAsRead(id: number): Promise<void>;
  markAllNotificationsAsRead(userId: number): Promise<void>;
  archiveNotification(id: number): Promise<void>;
  deleteExpiredNotifications(): Promise<void>;
  getNotificationSettings(userId: number): Promise<NotificationSettings | undefined>;
  updateNotificationSettings(userId: number, settings: Partial<InsertNotificationSettings>): Promise<NotificationSettings>;
  createNotificationSettings(settings: InsertNotificationSettings): Promise<NotificationSettings>;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    // Always use memory store due to database connectivity issues
    console.log("Using memory session store due to database connectivity issues");
    this.sessionStore = new session.MemoryStore();
  }

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(sql`${users.id} = ${id}`);
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(sql`${users.username} = ${username}`);
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async getUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async updateUser(id: number, data: Partial<Omit<User, "id">>): Promise<User> {
    const [user] = await db
      .update(users)
      .set(data)
      .where(sql`${users.id} = ${id}`)
      .returning();
    return user;
  }

  async deleteUser(id: number): Promise<void> {
    await db.delete(users).where(sql`${users.id} = ${id}`);
  }

  async createReport(report: InsertReport): Promise<Report> {
    const [newReport] = await db
      .insert(reports)
      .values({
        type: report.type,
        userId: report.userId,
        content: report.content,
        status: report.status || "pending",
        dateTime: new Date(report.dateTime),
        temperature: report.temperature || null,
        images: report.images || []
      })
      .returning();
    return newReport;
  }

  async getReports(): Promise<Report[]> {
    return await db.select().from(reports);
  }

  async getReportById(id: number): Promise<Report | undefined> {
    const [report] = await db.select().from(reports).where(sql`${reports.id} = ${id}`);
    return report;
  }

  async updateReportStatus(id: number, status: "pending" | "completed" | "archived"): Promise<void> {
    await db.update(reports)
      .set({ status })
      .where(sql`${reports.id} = ${id}`);
  }

  async archiveReport(id: number): Promise<void> {
    await db.update(reports)
      .set({ status: "archived" })
      .where(sql`${reports.id} = ${id}`);
  }

  async deleteReport(id: number): Promise<void> {
    await db.delete(reports).where(sql`${reports.id} = ${id}`);
  }

  async createTask(task: InsertMaintenanceTask): Promise<MaintenanceTask> {
    try {
      console.log('Creating task:', {
        name: task.name,
        frequency: task.frequency,
        category: task.category
      });

      const [newTask] = await db
        .insert(maintenanceTasks)
        .values({
          name: task.name,
          frequency: task.frequency,
          category: task.category,
          weatherDependency: task.weatherDependency || "anytime",
          order: task.order,
          notes: task.notes || null,
          lastResetAt: task.lastResetAt ? new Date(task.lastResetAt) : new Date(),
          isOverdue: false,
          priority: task.priority || 0,
          taskInformation: task.taskInformation || null
        })
        .returning();

      if (!newTask) {
        throw new Error('Task creation failed - no task returned');
      }

      console.log('Task created successfully:', newTask.name);
      return newTask;
    } catch (error: any) {
      console.error('Error creating task:', error);
      throw new Error(`Failed to create task ${task.name}: ${error.message}`);
    }
  }

  async updateTask(id: number, data: Partial<Omit<MaintenanceTask, "id">>): Promise<MaintenanceTask> {
    // Convert string dates to Date objects for timestamp fields
    const processedData: any = { ...data };
    if (processedData.completedAt && typeof processedData.completedAt === 'string') {
      processedData.completedAt = new Date(processedData.completedAt);
    }
    if (processedData.lastCompletedAt && typeof processedData.lastCompletedAt === 'string') {
      processedData.lastCompletedAt = new Date(processedData.lastCompletedAt);
    }
    if (processedData.lastResetAt && typeof processedData.lastResetAt === 'string') {
      processedData.lastResetAt = new Date(processedData.lastResetAt);
    }

    const [task] = await db
      .update(maintenanceTasks)
      .set(processedData)
      .where(sql`${maintenanceTasks.id} = ${id}`)
      .returning();
    return task;
  }

  async deleteTask(id: number): Promise<void> {
    await db.delete(maintenanceTasks).where(sql`${maintenanceTasks.id} = ${id}`);
  }

  async getTasks(): Promise<MaintenanceTask[]> {
    try {
      const tasks = await db
        .select()
        .from(maintenanceTasks)
        .orderBy(maintenanceTasks.category, maintenanceTasks.frequency, maintenanceTasks.order);

      console.log('Retrieved tasks count:', tasks.length);
      return tasks;
    } catch (error) {
      console.error('Error getting tasks:', error);
      throw error;
    }
  }

  async getTasksByCategory(category: string): Promise<MaintenanceTask[]> {
    return await db
      .select()
      .from(maintenanceTasks)
      .where(sql`${maintenanceTasks.category} = ${category}`)
      .orderBy(maintenanceTasks.frequency, maintenanceTasks.order);
  }

  async getOverdueTasks(): Promise<MaintenanceTask[]> {
    return await db
      .select()
      .from(maintenanceTasks)
      .where(sql`${maintenanceTasks.isOverdue} = true`);
  }

  async resetCompletedTasks(frequency: string): Promise<void> {
    const now = new Date();
    await db
      .update(maintenanceTasks)
      .set({
        completedAt: null,
        completedBy: null,
        lastResetAt: now,
        isOverdue: false
      })
      .where(sql`${maintenanceTasks.frequency} = ${frequency}`);
  }

  async markTaskOverdue(id: number): Promise<void> {
    await db
      .update(maintenanceTasks)
      .set({ isOverdue: true })
      .where(sql`${maintenanceTasks.id} = ${id}`);
  }

  async getTasksByFrequency(frequency: string): Promise<MaintenanceTask[]> {
    return await db
      .select()
      .from(maintenanceTasks)
      .where(sql`${maintenanceTasks.frequency} = ${frequency}`)
      .orderBy(maintenanceTasks.order);
  }

  async updateTaskOrder(id: number, order: number): Promise<void> {
    await db
      .update(maintenanceTasks)
      .set({ order })
      .where(sql`${maintenanceTasks.id} = ${id}`);
  }

  async completeTask(id: number, userId: number): Promise<MaintenanceTask> {
    const now = new Date();
    const [task] = await db
      .update(maintenanceTasks)
      .set({
        completedAt: now,
        completedBy: userId,
        lastCompletedAt: now
      })
      .where(sql`${maintenanceTasks.id} = ${id}`)
      .returning();
    return task;
  }

  async uncompleteTask(id: number): Promise<MaintenanceTask> {
    const [task] = await db
      .update(maintenanceTasks)
      .set({
        completedAt: null,
        completedBy: null
      })
      .where(sql`${maintenanceTasks.id} = ${id}`)
      .returning();
    return task;
  }

  async createCode(code: InsertCarwashCode): Promise<CarwashCode> {
    const [newCode] = await db
      .insert(carwashCodes)
      .values({
        code: code.code,
        type: code.type,
        status: "active",
        expiresAt: new Date(code.expiresAt),
        usedAt: null,
        batchId: code.batchId
      })
      .returning();
    return newCode;
  }

  async getCodes(status?: string): Promise<CarwashCode[]> {
    if (status) {
      return await db
        .select()
        .from(carwashCodes)
        .where(sql`${carwashCodes.status} = ${status}`);
    }
    return await db.select().from(carwashCodes);
  }

  async useCode(id: number): Promise<void> {
    await db.update(carwashCodes)
      .set({
        status: "used",
        usedAt: new Date()
      })
      .where(sql`${carwashCodes.id} = ${id}`);
  }

  async archiveCode(id: number): Promise<void> {
    await db.update(carwashCodes)
      .set({ status: "archived" })
      .where(sql`${carwashCodes.id} = ${id}`);
  }

  async updateCode(id: number, data: Partial<Omit<CarwashCode, "id" | "code">>): Promise<void> {
    await db.update(carwashCodes)
      .set(data)
      .where(sql`${carwashCodes.id} = ${id}`);
  }

  async updateTaskPriority(id: number, priority: number): Promise<void> {
    await db
      .update(maintenanceTasks)
      .set({ priority })
      .where(sql`${maintenanceTasks.id} = ${id}`);
  }

  async getTaskInformation(id: number): Promise<string | null> {
    const [task] = await db
      .select({ taskInformation: maintenanceTasks.taskInformation })
      .from(maintenanceTasks)
      .where(sql`${maintenanceTasks.id} = ${id}`);
    return task?.taskInformation || null;
  }

  async updateTaskInformation(id: number, information: string): Promise<void> {
    await db
      .update(maintenanceTasks)
      .set({ taskInformation: information })
      .where(sql`${maintenanceTasks.id} = ${id}`);
  }

  async createMaintenanceReport(date: Date): Promise<MaintenanceReport> {
    const tasks = await this.getTasks();
    const completedTasks = tasks.filter(t => t.completedAt).length;

    const [report] = await db
      .insert(maintenanceReports)
      .values({
        date,
        totalTasks: tasks.length,
        completedTasks,
        incompleteTasks: tasks.length - completedTasks,
        taskDetails: tasks,
        weatherCondition: "Not implemented", // TODO: Implement weather API integration
      })
      .returning();

    return report;
  }

  async getMaintenanceReport(date: Date): Promise<MaintenanceReport | undefined> {
    const [report] = await db
      .select()
      .from(maintenanceReports)
      .where(sql`DATE(${maintenanceReports.date}) = DATE(${date})`);
    return report;
  }

  async createDailyCount(count: InsertDailyCount): Promise<DailyCount> {
    // Convert types for database compatibility
    const processedCount = {
      ...count,
      countDate: typeof count.countDate === 'string' ? new Date(count.countDate) : count.countDate,
      countTime: typeof count.countTime === 'string' ? new Date(count.countTime) : count.countTime,
      // Convert numeric fields to strings (database uses numeric type which expects strings)
      floatEndDollars: count.floatEndDollars.toString(),
      floatEndTwoDollars: count.floatEndTwoDollars.toString(),
      atmAmount: count.atmAmount.toString(),
      createdAt: count.createdAt ? (typeof count.createdAt === 'string' ? new Date(count.createdAt) : count.createdAt) : undefined
    };
    
    const [newCount] = await db
      .insert(dailyCounts)
      .values(processedCount)
      .returning();
    return newCount;
  }

  async getDailyCounts(): Promise<DailyCount[]> {
    return await db
      .select()
      .from(dailyCounts)
      .orderBy(sql`${dailyCounts.countDate} DESC`);
  }

  async createCustomerFeedback(feedback: InsertCustomerFeedback): Promise<CustomerFeedback> {
    const [newFeedback] = await db
      .insert(customerFeedback)
      .values(feedback)
      .returning();
    return newFeedback;
  }

  async getCustomerFeedback(): Promise<CustomerFeedback[]> {
    return await db
      .select()
      .from(customerFeedback)
      .orderBy(sql`${customerFeedback.createdAt} DESC`);
  }

  // Smart Scheduling System methods
  async createScheduleRecommendation(recommendation: InsertScheduleRecommendation): Promise<SelectScheduleRecommendation> {
    const [newRecommendation] = await db
      .insert(scheduleRecommendations)
      .values({
        taskId: recommendation.taskId,
        recommendedTime: new Date(recommendation.recommendedTime),
        priority: recommendation.priority,
        reason: recommendation.reason,
        weatherCondition: recommendation.weatherCondition || null,
        temperature: recommendation.temperature || null,
        isCompleted: false,
      })
      .returning();
    return newRecommendation;
  }

  async getScheduleRecommendations(): Promise<SelectScheduleRecommendation[]> {
    return await db
      .select()
      .from(scheduleRecommendations)
      .orderBy(sql`${scheduleRecommendations.createdAt} DESC`);
  }

  async createScheduleOptimization(optimization: InsertScheduleOptimization): Promise<SelectScheduleOptimization> {
    const [newOptimization] = await db
      .insert(scheduleOptimizations)
      .values({
        date: optimization.date ? new Date(optimization.date) : new Date(),
        suggestedSequence: optimization.suggestedSequence.map(id => parseInt(id.toString())),
        estimatedDuration: optimization.estimatedDuration,
        weatherSuitability: optimization.weatherSuitability,
        recommendations: optimization.recommendations,
        actualDuration: optimization.actualDuration || null,
        efficiencyRating: optimization.efficiencyRating || null,
      })
      .returning();
    return newOptimization;
  }

  async getScheduleOptimizations(): Promise<SelectScheduleOptimization[]> {
    return await db
      .select()
      .from(scheduleOptimizations)
      .orderBy(sql`${scheduleOptimizations.createdAt} DESC`);
  }

  async markRecommendationCompleted(id: number): Promise<void> {
    await db
      .update(scheduleRecommendations)
      .set({ isCompleted: true })
      .where(sql`${scheduleRecommendations.id} = ${id}`);
  }

  async updateOptimizationResults(id: number, actualDuration: number, efficiencyRating: number): Promise<void> {
    await db
      .update(scheduleOptimizations)
      .set({ 
        actualDuration,
        efficiencyRating,
      })
      .where(sql`${scheduleOptimizations.id} = ${id}`);
  }

  async getFeedbackById(id: number): Promise<CustomerFeedback | null> {
    const result = await db
      .select()
      .from(customerFeedback)
      .where(sql`${customerFeedback.id} = ${id}`)
      .limit(1);
    return result[0] || null;
  }

  // Alias for compatibility
  async getFeedback(): Promise<CustomerFeedback[]> {
    return this.getCustomerFeedback();
  }

  // Real-time Notifications System methods
  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [newNotification] = await db
      .insert(notifications)
      .values({
        ...notification,
        createdAt: new Date(),
      })
      .returning();
    return newNotification;
  }

  async getNotifications(userId: number, limit = 50, includeRead = true): Promise<Notification[]> {
    const whereClause = includeRead 
      ? sql`${notifications.userId} = ${userId} AND ${notifications.isArchived} = false`
      : sql`${notifications.userId} = ${userId} AND ${notifications.isArchived} = false AND ${notifications.isRead} = false`;

    return await db
      .select()
      .from(notifications)
      .where(whereClause)
      .orderBy(sql`${notifications.createdAt} DESC`)
      .limit(limit);
  }

  async getUnreadNotificationsCount(userId: number): Promise<number> {
    const result = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(notifications)
      .where(sql`${notifications.userId} = ${userId} AND ${notifications.isRead} = false`);
    
    return result[0]?.count || 0;
  }

  async markNotificationAsRead(notificationId: number): Promise<void> {
    await db
      .update(notifications)
      .set({ 
        isRead: true,
        readAt: new Date(),
      })
      .where(sql`${notifications.id} = ${notificationId}`);
  }

  async markAllNotificationsAsRead(userId: number): Promise<void> {
    await db
      .update(notifications)
      .set({ 
        isRead: true,
        readAt: new Date(),
      })
      .where(sql`${notifications.userId} = ${userId} AND ${notifications.isRead} = false`);
  }

  async archiveNotification(notificationId: number): Promise<void> {
    await db
      .update(notifications)
      .set({ isArchived: true })
      .where(sql`${notifications.id} = ${notificationId}`);
  }

  async deleteExpiredNotifications(): Promise<void> {
    await db
      .delete(notifications)
      .where(sql`${notifications.expiresAt} IS NOT NULL AND ${notifications.expiresAt} < NOW()`);
  }

  // Notification settings methods
  async getNotificationSettings(userId: number): Promise<NotificationSettings | undefined> {
    const result = await db
      .select()
      .from(notificationSettings)
      .where(sql`${notificationSettings.userId} = ${userId}`)
      .limit(1);
    
    return result[0] || undefined;
  }

  async createNotificationSettings(settings: InsertNotificationSettings): Promise<NotificationSettings> {
    const [newSettings] = await db
      .insert(notificationSettings)
      .values({
        ...settings,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    return newSettings;
  }

  async updateNotificationSettings(userId: number, updates: Partial<InsertNotificationSettings>): Promise<NotificationSettings> {
    const [updatedSettings] = await db
      .update(notificationSettings)
      .set({ 
        ...updates,
        updatedAt: new Date(),
      })
      .where(sql`${notificationSettings.userId} = ${userId}`)
      .returning();
    
    return updatedSettings;
  }
}

export const storage = new DatabaseStorage();