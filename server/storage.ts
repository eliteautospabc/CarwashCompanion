import { users, reports, maintenanceTasks, carwashCodes } from "@shared/schema";
import type { 
  User, InsertUser, Report, InsertReport,
  MaintenanceTask, InsertMaintenanceTask,
  CarwashCode, InsertCarwashCode 
} from "@shared/schema";
import session from "express-session";
import createMemoryStore from "memorystore";

const MemoryStore = createMemoryStore(session);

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
  updateReportStatus(id: number, status: string): Promise<void>;

  // Maintenance operations
  createTask(task: InsertMaintenanceTask): Promise<MaintenanceTask>;
  getTasks(): Promise<MaintenanceTask[]>;
  updateTaskOrder(id: number, order: number): Promise<void>;

  // Code operations
  createCode(code: InsertCarwashCode): Promise<CarwashCode>;
  getCodes(status?: string): Promise<CarwashCode[]>;
  useCode(id: number): Promise<void>;
  archiveCode(id: number): Promise<void>;

  sessionStore: session.Store;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private reports: Map<number, Report>;
  private tasks: Map<number, MaintenanceTask>;
  private codes: Map<number, CarwashCode>;
  private currentId: { [key: string]: number };
  sessionStore: session.Store;

  constructor() {
    this.users = new Map();
    this.reports = new Map();
    this.tasks = new Map();
    this.codes = new Map();
    this.currentId = { users: 1, reports: 1, tasks: 1, codes: 1 };
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000,
    });
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentId.users++;
    const user = { 
      ...insertUser, 
      id,
      role: insertUser.role || "staff" 
    };
    this.users.set(id, user);
    return user;
  }

  async getUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async updateUser(id: number, data: Partial<Omit<User, "id">>): Promise<User> {
    const user = this.users.get(id);
    if (!user) {
      throw new Error("User not found");
    }
    const updatedUser = { ...user, ...data };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async deleteUser(id: number): Promise<void> {
    this.users.delete(id);
  }

  async createReport(report: InsertReport): Promise<Report> {
    const id = this.currentId.reports++;
    const newReport = { 
      ...report, 
      id,
      dateTime: report.dateTime || new Date(),
      status: report.status || "pending",
      temperature: report.temperature || null,
      images: report.images || []
    };
    this.reports.set(id, newReport);
    return newReport;
  }

  async getReports(): Promise<Report[]> {
    return Array.from(this.reports.values());
  }

  async getReportById(id: number): Promise<Report | undefined> {
    return this.reports.get(id);
  }

  async updateReportStatus(id: number, status: "pending" | "completed"): Promise<void> {
    const report = this.reports.get(id);
    if (report) {
      this.reports.set(id, { ...report, status });
    }
  }

  async createTask(task: InsertMaintenanceTask): Promise<MaintenanceTask> {
    const id = this.currentId.tasks++;
    const newTask = { 
      ...task, 
      id,
      weatherDependency: task.weatherDependency || "anytime"
    };
    this.tasks.set(id, newTask);
    return newTask;
  }

  async getTasks(): Promise<MaintenanceTask[]> {
    return Array.from(this.tasks.values());
  }

  async updateTaskOrder(id: number, order: number): Promise<void> {
    const task = this.tasks.get(id);
    if (task) {
      this.tasks.set(id, { ...task, order });
    }
  }

  async createCode(code: InsertCarwashCode): Promise<CarwashCode> {
    const id = this.currentId.codes++;
    const newCode = { 
      ...code, 
      id,
      status: code.status || "active",
      usedAt: code.usedAt || null,
      expiresAt: code.expiresAt || null
    };
    this.codes.set(id, newCode);
    return newCode;
  }

  async getCodes(status?: string): Promise<CarwashCode[]> {
    const codes = Array.from(this.codes.values());
    return status ? codes.filter(code => code.status === status) : codes;
  }

  async useCode(id: number): Promise<void> {
    const code = this.codes.get(id);
    if (code) {
      this.codes.set(id, { 
        ...code, 
        status: "used",
        usedAt: new Date()
      });
    }
  }

  async archiveCode(id: number): Promise<void> {
    const code = this.codes.get(id);
    if (code) {
      this.codes.set(id, { ...code, status: "archived" });
    }
  }
}

export const storage = new MemStorage();