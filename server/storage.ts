import {
  users,
  reports,
  maintenanceTasks,
  carwashCodes,
  type User,
  type InsertUser,
  type Report,
  type InsertReport,
  type MaintenanceTask,
  type InsertMaintenanceTask,
  type CarwashCode,
  type InsertCarwashCode,
  type MaintenanceReport,
} from "@shared/schema";
import { db } from "./db";
import { eq, sql } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  // User operations
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getUsers(): Promise<User[]>;
  updateUser(id: number, data: Partial<Omit<User, "id">>): Promise<User>;
  deleteUser(id: number): Promise<void>;

  // Report operations
  createReport(report: InsertReport): Promise<Report>;
  getReports(): Promise<Report[]>;
  getReportById(id: number): Promise<Report | undefined>;
  updateReportStatus(id: number, status: "pending" | "completed"): Promise<void>;

  // Maintenance operations
  createTask(task: InsertMaintenanceTask): Promise<MaintenanceTask>;
  updateTask(id: number, data: Partial<Omit<MaintenanceTask, "id">>): Promise<MaintenanceTask>;
  deleteTask(id: number): Promise<void>;
  getTasks(): Promise<MaintenanceTask[]>;
  getTasksByCategory(category: string): Promise<MaintenanceTask[]>;
  getOverdueTasks(): Promise<MaintenanceTask[]>;
  resetCompletedTasks(frequency: string): Promise<void>;
  markTaskOverdue(id: number): Promise<void>;
  completeTask(id: number, userId: number): Promise<void>;
  uncompleteTask(id: number): Promise<void>;
  getTasksByFrequency(frequency: string): Promise<MaintenanceTask[]>;
  updateTaskOrder(id: number, order: number): Promise<void>;
  updateTaskPriority(id: number, priority: number): Promise<void>;
  getTaskInformation(id: number): Promise<string | null>;
  updateTaskInformation(id: number, information: string): Promise<void>;

  // New maintenance report operations
  createMaintenanceReport(date: Date): Promise<MaintenanceReport>;
  getMaintenanceReport(date: Date): Promise<MaintenanceReport | undefined>;


  // Code operations
  createCode(code: InsertCarwashCode): Promise<CarwashCode>;
  getCodes(status?: string): Promise<CarwashCode[]>;
  useCode(id: number): Promise<void>;
  archiveCode(id: number): Promise<void>;
  updateCode(id: number, data: Partial<Omit<CarwashCode, "id" | "code">>): Promise<void>;

  sessionStore: session.Store;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({
      pool,
      createTableIfMissing: true
    });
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

  async updateReportStatus(id: number, status: "pending" | "completed"): Promise<void> {
    await db.update(reports)
      .set({ status })
      .where(sql`${reports.id} = ${id}`);
  }

  async createTask(task: InsertMaintenanceTask): Promise<MaintenanceTask> {
    try {
      console.log('Creating task:', task.name);
      const [newTask] = await db
        .insert(maintenanceTasks)
        .values({
          name: task.name,
          frequency: task.frequency,
          category: task.category,
          weatherDependency: task.weatherDependency || "anytime",
          order: task.order,
          notes: task.notes || null,
          lastResetAt: new Date(),
          isOverdue: false
        })
        .returning();
      console.log('Task created successfully:', newTask.name);
      return newTask;
    } catch (error) {
      console.error('Error creating task:', error);
      throw error;
    }
  }

  async updateTask(id: number, data: Partial<Omit<MaintenanceTask, "id">>): Promise<MaintenanceTask> {
    const [task] = await db
      .update(maintenanceTasks)
      .set(data)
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

  async completeTask(id: number, userId: number): Promise<void> {
    const now = new Date();
    await db
      .update(maintenanceTasks)
      .set({
        completedAt: now,
        completedBy: userId,
        lastCompletedAt: now
      })
      .where(sql`${maintenanceTasks.id} = ${id}`);
  }

  async uncompleteTask(id: number): Promise<void> {
    await db
      .update(maintenanceTasks)
      .set({
        completedAt: null,
        completedBy: null
      })
      .where(sql`${maintenanceTasks.id} = ${id}`);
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
}

export const storage = new DatabaseStorage();