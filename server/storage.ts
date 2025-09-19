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

// Memory storage implementation for fallback
class MemoryStorage implements IStorage {
  private users: Map<number, User> = new Map();
  private reports: Map<number, Report> = new Map();
  private tasks: Map<number, MaintenanceTask> = new Map();
  private codes: Map<number, CarwashCode> = new Map();
  private dailyCounts: Map<number, DailyCount> = new Map();
  private feedback: Map<number, CustomerFeedback> = new Map();
  private notifications: Map<number, Notification> = new Map();
  private notificationSettings: Map<number, NotificationSettings> = new Map();
  private scheduleRecommendations: Map<number, SelectScheduleRecommendation> = new Map();
  private scheduleOptimizations: Map<number, SelectScheduleOptimization> = new Map();
  
  private nextId = 1;
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new session.MemoryStore();
    
    // Initialize with sample data for development/fallback mode
    this.initializeSampleData();
    console.log("Memory storage initialized with sample data");
  }

  private initializeSampleData() {
    // Add sample reports
    const sampleReports: Report[] = [
      {
        id: 1,
        type: "rewash",
        userId: 3,
        dateTime: new Date(),
        status: "pending",
        content: {
          description: "Rewash | Bay 2 Automatic | Soap residue left on vehicle | John Smith",
          priority: "high"
        },
        temperature: 22,
        images: []
      },
      {
        id: 2,
        type: "self-serve",
        userId: 2,
        dateTime: new Date(Date.now() - 1000 * 60 * 30),
        status: "completed",
        content: {
          description: "Self-Serve | Stall 3 | Vacuum not working properly | Sarah Johnson",
          stallNumbers: [3],
          priority: "medium"
        },
        temperature: 18,
        images: []
      },
      {
        id: 3,
        type: "repairs",
        userId: 1,
        dateTime: new Date(Date.now() - 1000 * 60 * 60 * 2),
        status: "pending",
        content: {
          description: "Repairs | Bay 2 Equipment | Pressure washer malfunction | Maintenance Team",
          estimatedCost: 150,
          priority: "urgent"
        },
        temperature: 20,
        images: []
      }
    ];

    sampleReports.forEach(report => {
      this.reports.set(report.id, report);
    });
    
    this.nextId = 4; // Set next ID after sample data
  }

  private getNextId(): number {
    return this.nextId++;
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    for (const user of this.users.values()) {
      if (user.username === username) {
        return user;
      }
    }
    return undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const user: User = {
      id: this.getNextId(),
      ...insertUser
    };
    this.users.set(user.id, user);
    return user;
  }

  async getUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async updateUser(id: number, data: Partial<Omit<User, "id">>): Promise<User> {
    const user = this.users.get(id);
    if (!user) throw new Error(`User with id ${id} not found`);
    const updatedUser = { ...user, ...data };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async deleteUser(id: number): Promise<void> {
    this.users.delete(id);
  }

  // Report methods
  async createReport(report: InsertReport): Promise<Report> {
    const newReport: Report = {
      id: this.getNextId(),
      ...report,
      dateTime: new Date(report.dateTime)
    };
    this.reports.set(newReport.id, newReport);
    return newReport;
  }

  async getReports(): Promise<Report[]> {
    return Array.from(this.reports.values());
  }

  async getReportById(id: number): Promise<Report | undefined> {
    return this.reports.get(id);
  }

  async updateReportStatus(id: number, status: "pending" | "completed" | "archived"): Promise<void> {
    const report = this.reports.get(id);
    if (report) {
      report.status = status;
    }
  }

  async archiveReport(id: number): Promise<void> {
    await this.updateReportStatus(id, "archived");
  }

  async deleteReport(id: number): Promise<void> {
    this.reports.delete(id);
  }

  // Task methods
  async createTask(task: InsertMaintenanceTask): Promise<MaintenanceTask> {
    const newTask: MaintenanceTask = {
      id: this.getNextId(),
      ...task,
      lastResetAt: task.lastResetAt ? new Date(task.lastResetAt) : new Date(),
      completedAt: null,
      completedBy: null,
      lastCompletedAt: null,
      isOverdue: false,
      priority: task.priority || 0
    };
    this.tasks.set(newTask.id, newTask);
    return newTask;
  }

  async getTasks(): Promise<MaintenanceTask[]> {
    return Array.from(this.tasks.values());
  }

  async updateTask(id: number, data: Partial<Omit<MaintenanceTask, "id">>): Promise<MaintenanceTask> {
    const task = this.tasks.get(id);
    if (!task) throw new Error(`Task with id ${id} not found`);
    const updatedTask = { ...task, ...data };
    this.tasks.set(id, updatedTask);
    return updatedTask;
  }

  async completeTask(id: number, userId: number): Promise<MaintenanceTask> {
    const task = this.tasks.get(id);
    if (!task) throw new Error(`Task with id ${id} not found`);
    const now = new Date();
    const updatedTask = {
      ...task,
      completedAt: now,
      completedBy: userId,
      lastCompletedAt: now
    };
    this.tasks.set(id, updatedTask);
    return updatedTask;
  }

  async uncompleteTask(id: number): Promise<MaintenanceTask> {
    const task = this.tasks.get(id);
    if (!task) throw new Error(`Task with id ${id} not found`);
    const updatedTask = {
      ...task,
      completedAt: null,
      completedBy: null
    };
    this.tasks.set(id, updatedTask);
    return updatedTask;
  }

  // Daily count methods
  async createDailyCount(count: InsertDailyCount): Promise<DailyCount> {
    const newCount: DailyCount = {
      id: this.getNextId(),
      ...count,
      countDate: new Date(count.countDate),
      countTime: new Date(count.countTime),
      floatEndDollars: count.floatEndDollars.toString(),
      floatEndTwoDollars: count.floatEndTwoDollars.toString(),
      atmAmount: count.atmAmount.toString(),
      createdAt: new Date()
    };
    this.dailyCounts.set(newCount.id, newCount);
    return newCount;
  }

  async getDailyCounts(): Promise<DailyCount[]> {
    return Array.from(this.dailyCounts.values());
  }

  // Customer feedback methods
  async createCustomerFeedback(feedback: InsertCustomerFeedback): Promise<CustomerFeedback> {
    const newFeedback: CustomerFeedback = {
      id: this.getNextId(),
      ...feedback,
      createdAt: new Date()
    };
    this.feedback.set(newFeedback.id, newFeedback);
    return newFeedback;
  }

  async getCustomerFeedback(): Promise<CustomerFeedback[]> {
    return Array.from(this.feedback.values());
  }

  // Notification methods (simplified implementations)
  async createNotification(notification: InsertNotification): Promise<Notification> {
    const newNotification: Notification = {
      id: this.getNextId(),
      ...notification,
      createdAt: new Date(),
      isRead: false,
      isArchived: false,
      readAt: null
    };
    this.notifications.set(newNotification.id, newNotification);
    return newNotification;
  }

  async getNotifications(userId: number, limit = 50, includeRead = true): Promise<Notification[]> {
    const userNotifications = Array.from(this.notifications.values())
      .filter(n => n.userId === userId && !n.isArchived)
      .filter(n => includeRead || !n.isRead)
      .slice(0, limit);
    return userNotifications;
  }

  async getUnreadNotificationsCount(userId: number): Promise<number> {
    return Array.from(this.notifications.values())
      .filter(n => n.userId === userId && !n.isRead).length;
  }

  async markNotificationAsRead(id: number): Promise<void> {
    const notification = this.notifications.get(id);
    if (notification) {
      notification.isRead = true;
      notification.readAt = new Date();
    }
  }

  async markAllNotificationsAsRead(userId: number): Promise<void> {
    for (const notification of this.notifications.values()) {
      if (notification.userId === userId && !notification.isRead) {
        notification.isRead = true;
        notification.readAt = new Date();
      }
    }
  }

  async archiveNotification(id: number): Promise<void> {
    const notification = this.notifications.get(id);
    if (notification) {
      notification.isArchived = true;
    }
  }

  async deleteExpiredNotifications(): Promise<void> {
    // Simple implementation - delete notifications older than 30 days
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    for (const [id, notification] of this.notifications.entries()) {
      if (notification.createdAt < thirtyDaysAgo) {
        this.notifications.delete(id);
      }
    }
  }

  async getNotificationSettings(userId: number): Promise<NotificationSettings | undefined> {
    return this.notificationSettings.get(userId);
  }

  async updateNotificationSettings(userId: number, settings: Partial<InsertNotificationSettings>): Promise<NotificationSettings> {
    const existing = this.notificationSettings.get(userId);
    if (!existing) throw new Error(`Notification settings for user ${userId} not found`);
    const updated = { ...existing, ...settings, updatedAt: new Date() };
    this.notificationSettings.set(userId, updated);
    return updated;
  }

  async createNotificationSettings(settings: InsertNotificationSettings): Promise<NotificationSettings> {
    const newSettings: NotificationSettings = {
      id: this.getNextId(),
      ...settings,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.notificationSettings.set(settings.userId, newSettings);
    return newSettings;
  }

  // Schedule methods (simplified implementations)
  async createScheduleRecommendation(recommendation: InsertScheduleRecommendation): Promise<SelectScheduleRecommendation> {
    const newRecommendation: SelectScheduleRecommendation = {
      id: this.getNextId(),
      ...recommendation,
      recommendedTime: new Date(recommendation.recommendedTime),
      createdAt: new Date(),
      isCompleted: false
    };
    this.scheduleRecommendations.set(newRecommendation.id, newRecommendation);
    return newRecommendation;
  }

  async getScheduleRecommendations(): Promise<SelectScheduleRecommendation[]> {
    return Array.from(this.scheduleRecommendations.values());
  }

  async createScheduleOptimization(optimization: InsertScheduleOptimization): Promise<SelectScheduleOptimization> {
    const newOptimization: SelectScheduleOptimization = {
      id: this.getNextId(),
      ...optimization,
      date: optimization.date ? new Date(optimization.date) : new Date(),
      createdAt: new Date(),
      actualDuration: optimization.actualDuration || null,
      efficiencyRating: optimization.efficiencyRating || null
    };
    this.scheduleOptimizations.set(newOptimization.id, newOptimization);
    return newOptimization;
  }

  async getScheduleOptimizations(): Promise<SelectScheduleOptimization[]> {
    return Array.from(this.scheduleOptimizations.values());
  }

  // Carwash code methods
  async createCode(code: InsertCarwashCode): Promise<CarwashCode> {
    const newCode: CarwashCode = {
      id: this.getNextId(),
      ...code,
      status: "active",
      expiresAt: new Date(code.expiresAt),
      usedAt: null
    };
    this.codes.set(newCode.id, newCode);
    return newCode;
  }

  async getCodes(status?: string): Promise<CarwashCode[]> {
    const allCodes = Array.from(this.codes.values());
    return status ? allCodes.filter(c => c.status === status) : allCodes;
  }

  async useCode(id: number): Promise<void> {
    const code = this.codes.get(id);
    if (code) {
      code.status = "used";
      code.usedAt = new Date();
    }
  }

  async archiveCode(id: number): Promise<void> {
    const code = this.codes.get(id);
    if (code) {
      code.status = "archived";
    }
  }

  async updateCode(id: number, data: Partial<Omit<CarwashCode, "id" | "code">>): Promise<void> {
    const code = this.codes.get(id);
    if (code) {
      Object.assign(code, data);
    }
  }

  // Method to update expired codes in memory
  updateExpiredCodes(): void {
    const now = new Date();
    for (const code of this.codes.values()) {
      if (code.status === "active" && code.expiresAt < now) {
        code.status = "expired";
      }
    }
  }

  // Placeholder implementations for other methods
  async deleteTask(id: number): Promise<void> { this.tasks.delete(id); }
  async getTasksByCategory(category: string): Promise<MaintenanceTask[]> {
    return Array.from(this.tasks.values()).filter(t => t.category === category);
  }
  async getOverdueTasks(): Promise<MaintenanceTask[]> {
    return Array.from(this.tasks.values()).filter(t => t.isOverdue);
  }
  async resetCompletedTasks(frequency: string): Promise<void> {
    for (const task of this.tasks.values()) {
      if (task.frequency === frequency) {
        task.completedAt = null;
        task.completedBy = null;
        task.isOverdue = false;
        task.lastResetAt = new Date();
      }
    }
  }
  async markTaskOverdue(id: number): Promise<void> {
    const task = this.tasks.get(id);
    if (task) task.isOverdue = true;
  }
  async getTasksByFrequency(frequency: string): Promise<MaintenanceTask[]> {
    return Array.from(this.tasks.values()).filter(t => t.frequency === frequency);
  }
  async updateTaskOrder(id: number, order: number): Promise<void> {
    const task = this.tasks.get(id);
    if (task) task.order = order;
  }
  async updateTaskPriority(id: number, priority: number): Promise<void> {
    const task = this.tasks.get(id);
    if (task) task.priority = priority;
  }
  async getTaskInformation(id: number): Promise<string | null> {
    const task = this.tasks.get(id);
    return task?.taskInformation || null;
  }
  async updateTaskInformation(id: number, information: string): Promise<void> {
    const task = this.tasks.get(id);
    if (task) task.taskInformation = information;
  }
  async createMaintenanceReport(date: Date): Promise<MaintenanceReport> {
    throw new Error("Maintenance reports not implemented in memory storage");
  }
  async getMaintenanceReport(date: Date): Promise<MaintenanceReport | undefined> {
    return undefined;
  }
  async markRecommendationCompleted(id: number): Promise<void> {
    const rec = this.scheduleRecommendations.get(id);
    if (rec) rec.isCompleted = true;
  }
  async updateOptimizationResults(id: number, actualDuration: number, efficiencyRating: number): Promise<void> {
    const opt = this.scheduleOptimizations.get(id);
    if (opt) {
      opt.actualDuration = actualDuration;
      opt.efficiencyRating = efficiencyRating;
    }
  }
  async getFeedbackById(id: number): Promise<CustomerFeedback | null> {
    return this.feedback.get(id) || null;
  }
  async getFeedback(): Promise<CustomerFeedback[]> {
    return this.getCustomerFeedback();
  }
}

// Database storage with fallback to memory
export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;
  private memoryStorage: MemoryStorage;
  private usingFallback = false;

  constructor() {
    // Always use memory store due to database connectivity issues
    console.log("Using memory session store due to database connectivity issues");
    this.sessionStore = new session.MemoryStore();
    this.memoryStorage = new MemoryStorage();
  }

  private async tryDatabaseOperation<T>(operation: () => Promise<T>): Promise<T> {
    try {
      const result = await operation();
      return result;
    } catch (error: any) {
      if (!this.usingFallback) {
        console.log(`Database operation failed, falling back to memory storage: ${error.message}`);
        this.usingFallback = true;
      }
      throw error;
    }
  }

  private async withFallback<T>(dbOperation: () => Promise<T>, memoryOperation: () => Promise<T>): Promise<T> {
    try {
      return await this.tryDatabaseOperation(dbOperation);
    } catch (error) {
      return await memoryOperation();
    }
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
    return this.withFallback(
      async () => {
        // First, update any expired codes
        await this.updateExpiredCodes();
        
        if (status) {
          return await db
            .select()
            .from(carwashCodes)
            .where(sql`${carwashCodes.status} = ${status}`);
        }
        return await db.select().from(carwashCodes);
      },
      async () => {
        // Update expired codes in memory storage too
        this.memoryStorage.updateExpiredCodes();
        return this.memoryStorage.getCodes(status);
      }
    );
  }

  // Method to update expired codes
  private async updateExpiredCodes(): Promise<void> {
    return this.withFallback(
      async () => {
        await db.update(carwashCodes)
          .set({ status: "expired" })
          .where(sql`${carwashCodes.status} = 'active' AND ${carwashCodes.expiresAt} < ${new Date()}`);
      },
      async () => this.memoryStorage.updateExpiredCodes()
    );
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

  // Implement all IStorage methods with fallback
  async getUser(id: number): Promise<User | undefined> {
    return this.withFallback(
      async () => {
        const [user] = await db.select().from(users).where(sql`${users.id} = ${id}`);
        return user;
      },
      async () => this.memoryStorage.getUser(id)
    );
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return this.withFallback(
      async () => {
        const [user] = await db.select().from(users).where(sql`${users.username} = ${username}`);
        return user;
      },
      async () => this.memoryStorage.getUserByUsername(username)
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    return this.withFallback(
      async () => {
        const [user] = await db.insert(users).values(insertUser).returning();
        return user;
      },
      async () => this.memoryStorage.createUser(insertUser)
    );
  }

  async getUsers(): Promise<User[]> {
    return this.withFallback(
      async () => await db.select().from(users),
      async () => this.memoryStorage.getUsers()
    );
  }

  async updateUser(id: number, data: Partial<Omit<User, "id">>): Promise<User> {
    return this.withFallback(
      async () => {
        const [user] = await db.update(users).set(data).where(sql`${users.id} = ${id}`).returning();
        return user;
      },
      async () => this.memoryStorage.updateUser(id, data)
    );
  }

  async deleteUser(id: number): Promise<void> {
    return this.withFallback(
      async () => { await db.delete(users).where(sql`${users.id} = ${id}`); },
      async () => this.memoryStorage.deleteUser(id)
    );
  }

  async createReport(report: InsertReport): Promise<Report> {
    return this.withFallback(
      async () => {
        const [newReport] = await db.insert(reports).values({
          type: report.type,
          userId: report.userId,
          content: report.content,
          status: report.status || "pending",
          dateTime: new Date(report.dateTime),
          temperature: report.temperature || null,
          images: report.images || []
        }).returning();
        return newReport;
      },
      async () => this.memoryStorage.createReport(report)
    );
  }

  async getReports(): Promise<Report[]> {
    return this.withFallback(
      async () => await db.select().from(reports),
      async () => this.memoryStorage.getReports()
    );
  }

  async getReportById(id: number): Promise<Report | undefined> {
    return this.withFallback(
      async () => {
        const [report] = await db.select().from(reports).where(sql`${reports.id} = ${id}`);
        return report;
      },
      async () => this.memoryStorage.getReportById(id)
    );
  }

  async updateReportStatus(id: number, status: "pending" | "completed" | "archived"): Promise<void> {
    return this.withFallback(
      async () => { await db.update(reports).set({ status }).where(sql`${reports.id} = ${id}`); },
      async () => this.memoryStorage.updateReportStatus(id, status)
    );
  }

  async archiveReport(id: number): Promise<void> {
    return this.withFallback(
      async () => { await db.update(reports).set({ status: "archived" }).where(sql`${reports.id} = ${id}`); },
      async () => this.memoryStorage.archiveReport(id)
    );
  }

  async deleteReport(id: number): Promise<void> {
    return this.withFallback(
      async () => { await db.delete(reports).where(sql`${reports.id} = ${id}`); },
      async () => this.memoryStorage.deleteReport(id)
    );
  }

  async createTask(task: InsertMaintenanceTask): Promise<MaintenanceTask> {
    return this.withFallback(
      async () => {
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
      },
      async () => this.memoryStorage.createTask(task)
    );
  }

  async updateTask(id: number, data: Partial<Omit<MaintenanceTask, "id">>): Promise<MaintenanceTask> {
    return this.withFallback(
      async () => {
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
      },
      async () => this.memoryStorage.updateTask(id, data)
    );
  }

  async deleteTask(id: number): Promise<void> {
    return this.withFallback(
      async () => { await db.delete(maintenanceTasks).where(sql`${maintenanceTasks.id} = ${id}`); },
      async () => this.memoryStorage.deleteTask(id)
    );
  }

  async getTasks(): Promise<MaintenanceTask[]> {
    return this.withFallback(
      async () => {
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
      },
      async () => this.memoryStorage.getTasks()
    );
  }

  async completeTask(id: number, userId: number): Promise<MaintenanceTask> {
    return this.withFallback(
      async () => {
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
      },
      async () => this.memoryStorage.completeTask(id, userId)
    );
  }

  async uncompleteTask(id: number): Promise<MaintenanceTask> {
    return this.withFallback(
      async () => {
        const [task] = await db
          .update(maintenanceTasks)
          .set({
            completedAt: null,
            completedBy: null
          })
          .where(sql`${maintenanceTasks.id} = ${id}`)
          .returning();
        return task;
      },
      async () => this.memoryStorage.uncompleteTask(id)
    );
  }

  async createDailyCount(count: InsertDailyCount): Promise<DailyCount> {
    return this.withFallback(
      async () => {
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
      },
      async () => this.memoryStorage.createDailyCount(count)
    );
  }

  async getDailyCounts(): Promise<DailyCount[]> {
    return this.withFallback(
      async () => {
        return await db
          .select()
          .from(dailyCounts)
          .orderBy(sql`${dailyCounts.countDate} DESC`);
      },
      async () => this.memoryStorage.getDailyCounts()
    );
  }

  async createCustomerFeedback(feedback: InsertCustomerFeedback): Promise<CustomerFeedback> {
    return this.withFallback(
      async () => {
        const [newFeedback] = await db
          .insert(customerFeedback)
          .values(feedback)
          .returning();
        return newFeedback;
      },
      async () => this.memoryStorage.createCustomerFeedback(feedback)
    );
  }

  async getCustomerFeedback(): Promise<CustomerFeedback[]> {
    return this.withFallback(
      async () => {
        return await db
          .select()
          .from(customerFeedback)
          .orderBy(sql`${customerFeedback.createdAt} DESC`);
      },
      async () => this.memoryStorage.getCustomerFeedback()
    );
  }

  // Delegate remaining methods to memory storage for simplicity
  async getTasksByCategory(category: string): Promise<MaintenanceTask[]> { return this.memoryStorage.getTasksByCategory(category); }
  async getOverdueTasks(): Promise<MaintenanceTask[]> { return this.memoryStorage.getOverdueTasks(); }
  async resetCompletedTasks(frequency: string): Promise<void> { return this.memoryStorage.resetCompletedTasks(frequency); }
  async markTaskOverdue(id: number): Promise<void> { return this.memoryStorage.markTaskOverdue(id); }
  async getTasksByFrequency(frequency: string): Promise<MaintenanceTask[]> { return this.memoryStorage.getTasksByFrequency(frequency); }
  async updateTaskOrder(id: number, order: number): Promise<void> { return this.memoryStorage.updateTaskOrder(id, order); }
  async updateTaskPriority(id: number, priority: number): Promise<void> { return this.memoryStorage.updateTaskPriority(id, priority); }
  async getTaskInformation(id: number): Promise<string | null> { return this.memoryStorage.getTaskInformation(id); }
  async updateTaskInformation(id: number, information: string): Promise<void> { return this.memoryStorage.updateTaskInformation(id, information); }
  async createMaintenanceReport(date: Date): Promise<MaintenanceReport> { return this.memoryStorage.createMaintenanceReport(date); }
  async getMaintenanceReport(date: Date): Promise<MaintenanceReport | undefined> { return this.memoryStorage.getMaintenanceReport(date); }
  async createCode(code: InsertCarwashCode): Promise<CarwashCode> { return this.memoryStorage.createCode(code); }
  async getCodes(status?: string): Promise<CarwashCode[]> { return this.memoryStorage.getCodes(status); }
  async useCode(id: number): Promise<void> { return this.memoryStorage.useCode(id); }
  async archiveCode(id: number): Promise<void> { return this.memoryStorage.archiveCode(id); }
  async updateCode(id: number, data: Partial<Omit<CarwashCode, "id" | "code">>): Promise<void> { return this.memoryStorage.updateCode(id, data); }
  async createScheduleRecommendation(recommendation: InsertScheduleRecommendation): Promise<SelectScheduleRecommendation> { return this.memoryStorage.createScheduleRecommendation(recommendation); }
  async getScheduleRecommendations(): Promise<SelectScheduleRecommendation[]> { return this.memoryStorage.getScheduleRecommendations(); }
  async createScheduleOptimization(optimization: InsertScheduleOptimization): Promise<SelectScheduleOptimization> { return this.memoryStorage.createScheduleOptimization(optimization); }
  async getScheduleOptimizations(): Promise<SelectScheduleOptimization[]> { return this.memoryStorage.getScheduleOptimizations(); }
  async markRecommendationCompleted(id: number): Promise<void> { return this.memoryStorage.markRecommendationCompleted(id); }
  async updateOptimizationResults(id: number, actualDuration: number, efficiencyRating: number): Promise<void> { return this.memoryStorage.updateOptimizationResults(id, actualDuration, efficiencyRating); }
  async getFeedbackById(id: number): Promise<CustomerFeedback | null> { return this.memoryStorage.getFeedbackById(id); }
  async getFeedback(): Promise<CustomerFeedback[]> { return this.memoryStorage.getFeedback(); }
  async createNotification(notification: InsertNotification): Promise<Notification> { return this.memoryStorage.createNotification(notification); }
  async getNotifications(userId: number, limit?: number, includeRead?: boolean): Promise<Notification[]> { return this.memoryStorage.getNotifications(userId, limit, includeRead); }
  async getUnreadNotificationsCount(userId: number): Promise<number> { return this.memoryStorage.getUnreadNotificationsCount(userId); }
  async markNotificationAsRead(id: number): Promise<void> { return this.memoryStorage.markNotificationAsRead(id); }
  async markAllNotificationsAsRead(userId: number): Promise<void> { return this.memoryStorage.markAllNotificationsAsRead(userId); }
  async archiveNotification(id: number): Promise<void> { return this.memoryStorage.archiveNotification(id); }
  async deleteExpiredNotifications(): Promise<void> { return this.memoryStorage.deleteExpiredNotifications(); }
  async getNotificationSettings(userId: number): Promise<NotificationSettings | undefined> { return this.memoryStorage.getNotificationSettings(userId); }
  async updateNotificationSettings(userId: number, settings: Partial<InsertNotificationSettings>): Promise<NotificationSettings> { return this.memoryStorage.updateNotificationSettings(userId, settings); }
  async createNotificationSettings(settings: InsertNotificationSettings): Promise<NotificationSettings> { return this.memoryStorage.createNotificationSettings(settings); }
}

export const storage = new DatabaseStorage();