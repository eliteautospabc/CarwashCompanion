import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { z } from "zod";
import multer from 'multer';
import { insertReportSchema } from "@shared/schema";

// Add proper types for multer request
interface MulterRequest extends Request {
  files: Express.Multer.File[];
}

// Configure multer for handling file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 10 // Maximum 10 files
  },
  fileFilter: (_req: Express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

export async function registerRoutes(app: Express): Promise<Server> {
  setupAuth(app);

  // Users
  app.get("/api/users", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }
    const users = await storage.getUsers();
    res.json(users);
  });

  app.patch("/api/users/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    const userId = parseInt(req.params.id);
    const updateSchema = z.object({
      username: z.string().optional(),
      password: z.string().optional(),
      role: z.enum(["staff", "owner"]).optional(),
    });

    const data = updateSchema.parse(req.body);
    const user = await storage.updateUser(userId, data);
    res.json(user);
  });

  app.delete("/api/users/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    const userId = parseInt(req.params.id);
    // Prevent deleting yourself
    if (userId === req.user.id) {
      return res.status(400).send("Cannot delete your own account");
    }

    await storage.deleteUser(userId);
    res.sendStatus(200);
  });

  // Reports
  app.post("/api/reports", upload.array('images'), async (req: MulterRequest, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      console.log('Received form data:', {
        body: req.body,
        files: req.files,
      });

      let content;
      try {
        content = JSON.parse(req.body.content);
      } catch (e) {
        console.error('Content parsing error:', e, 'Raw content:', req.body.content);
        return res.status(400).json({
          message: "Invalid report content format",
          details: process.env.NODE_ENV === 'development' ? e.message : undefined
        });
      }

      const userId = parseInt(req.body.userId);
      const type = req.body.type;
      const status = req.body.status || "pending";
      const dateTime = new Date(); // Always use current server time

      if (!content || !userId || !type) {
        return res.status(400).json({
          message: "Missing required fields"
        });
      }

      // Process images if any
      const images = (req.files as Express.Multer.File[] || []).map(file => ({
        data: file.buffer.toString('base64'),
        mimeType: file.mimetype
      }));

      // Create the report
      const report = await storage.createReport({
        type,
        userId,
        content,
        images,
        status,
        dateTime,
        temperature: null
      });

      // If a carwash code was used, mark it as used
      if (content.carwashCodeNeeded && content.carwashCode) {
        const codes = await storage.getCodes();
        const code = codes.find(c => c.code === content.carwashCode && c.status === "active");

        if (code) {
          await storage.updateCode(code.id, {
            status: "used",
            usedAt: dateTime,
            usedByReportId: report.id
          });
        }
      }

      res.status(201).json(report);
    } catch (error: any) {
      console.error('Report creation error:', error);
      res.status(400).json({
        message: error.message || "Failed to create report"
      });
    }
  });

  app.get("/api/reports", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const reports = await storage.getReports();
    res.json(reports);
  });

  app.patch("/api/reports/:id/status", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    const statusSchema = z.enum(["pending", "completed"]);
    const status = statusSchema.parse(req.body.status);
    await storage.updateReportStatus(parseInt(req.params.id), status);
    res.sendStatus(200);
  });

  // Maintenance Tasks
  app.post("/api/tasks", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    const task = await storage.createTask(req.body);
    res.status(201).json(task);
  });

  app.get("/api/tasks", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const tasks = await storage.getTasks();
    res.json(tasks);
  });

  app.patch("/api/tasks/:id/order", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    const order = z.number().parse(req.body.order);
    await storage.updateTaskOrder(parseInt(req.params.id), order);
    res.sendStatus(200);
  });

  app.post("/api/tasks/:id/complete", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    await storage.completeTask(parseInt(req.params.id), req.user.id);
    res.sendStatus(200);
  });

  app.post("/api/tasks/:id/uncomplete", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    await storage.uncompleteTask(parseInt(req.params.id));
    res.sendStatus(200);
  });

  app.get("/api/tasks/frequency/:frequency", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const tasks = await storage.getTasksByFrequency(req.params.frequency);
    res.json(tasks);
  });

  // New task management endpoints
  app.patch("/api/tasks/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    const taskId = parseInt(req.params.id);
    const task = await storage.updateTask(taskId, req.body);
    res.json(task);
  });

  app.delete("/api/tasks/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    const taskId = parseInt(req.params.id);
    await storage.deleteTask(taskId);
    res.sendStatus(200);
  });

  app.get("/api/tasks/overdue", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const tasks = await storage.getOverdueTasks();
    res.json(tasks);
  });

  app.get("/api/tasks/category/:category", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const tasks = await storage.getTasksByCategory(req.params.category);
    res.json(tasks);
  });

  // Add cron endpoints for task reset
  app.post("/api/tasks/reset/daily", async (req, res) => {
    try {
      // Reset morning and evening tasks
      await storage.resetCompletedTasks("morning");
      await storage.resetCompletedTasks("evening");
      res.sendStatus(200);
    } catch (error) {
      console.error("Error resetting daily tasks:", error);
      res.status(500).json({ message: "Failed to reset daily tasks" });
    }
  });

  app.post("/api/tasks/reset/weekly", async (req, res) => {
    try {
      await storage.resetCompletedTasks("weekly");
      res.sendStatus(200);
    } catch (error) {
      console.error("Error resetting weekly tasks:", error);
      res.status(500).json({ message: "Failed to reset weekly tasks" });
    }
  });

  app.post("/api/tasks/reset/monthly", async (req, res) => {
    try {
      await storage.resetCompletedTasks("monthly");
      res.sendStatus(200);
    } catch (error) {
      console.error("Error resetting monthly tasks:", error);
      res.status(500).json({ message: "Failed to reset monthly tasks" });
    }
  });


  // Carwash Codes
  app.post("/api/codes", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    const { codes, type, expiresAt } = req.body;

    try {
      // Create each code in the batch
      const createdCodes = await Promise.all(
        codes.map(code =>
          storage.createCode({
            code,
            type,
            expiresAt,
            batchId: new Date().toISOString() // Group codes created together
          })
        )
      );

      res.status(201).json(createdCodes);
    } catch (error: any) {
      res.status(400).json({
        message: error.message || "Failed to create codes"
      });
    }
  });

  app.get("/api/codes", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const status = req.query.status as string | undefined;
    const codes = await storage.getCodes(status);
    res.json(codes);
  });

  app.post("/api/codes/:id/use", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    await storage.useCode(parseInt(req.params.id));
    res.sendStatus(200);
  });

  app.post("/api/codes/:id/archive", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }
    await storage.archiveCode(parseInt(req.params.id));
    res.sendStatus(200);
  });

  // Add the logout route
  app.post("/api/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ message: "Error logging out" });
      }
      res.sendStatus(200);
    });
  });

  // Initialize maintenance tasks if none exist
  app.post("/api/tasks/initialize", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    try {
      // Check if tasks already exist
      const existingTasks = await storage.getTasks();
      if (existingTasks.length > 0) {
        return res.status(200).json({ message: "Tasks already initialized" });
      }

      const initialTasks = [
        // Morning Tasks
        {
          name: "Turn on alarm",
          frequency: "morning" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 1,
        },
        {
          name: "Open Automatic Entrance & Exit Doors",
          frequency: "morning" as const,
          category: "Maintenance" as const,
          weatherDependency: "temperature_above_5" as const,
          order: 2,
        },
        {
          name: "Input Daily Count for Change Machine & ATM",
          frequency: "morning" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 3,
        },
        {
          name: "Check equipment room for air leaks & water leaks",
          frequency: "morning" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 4,
          notes: "Make report if a problem"
        },
        {
          name: "Check Automatic Washes for air leaks & water leaks",
          frequency: "morning" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 5,
          notes: "Make report if a problem"
        },
        {
          name: "Check & Clean Site, Vacuum Stations and Electric Chargers",
          frequency: "morning" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 6,
        },
        {
          name: "Check Self Serve bays and remove garbage",
          frequency: "morning" as const,
          category: "Self-Serve/Vacuum" as const,
          weatherDependency: "anytime" as const,
          order: 7,
          notes: "Including brush holder"
        },
        {
          name: "Check Self Serve hoses and brushes",
          frequency: "morning" as const,
          category: "Self-Serve/Vacuum" as const,
          weatherDependency: "anytime" as const,
          order: 8,
          notes: "Make report if they need replacing"
        },
        {
          name: "Check Vacuum and Fragrance Hoses",
          frequency: "morning" as const,
          category: "Self-Serve/Vacuum" as const,
          weatherDependency: "anytime" as const,
          order: 9,
          notes: "Make report if they need replacing"
        },
        {
          name: "Check Electric Car Charger lines",
          frequency: "morning" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 10,
        },
        {
          name: "Empty trash cans",
          frequency: "morning" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 11,
        },
        {
          name: "Wipe vacuum stations and organize hoses",
          frequency: "morning" as const,
          category: "Self-Serve/Vacuum" as const,
          weatherDependency: "anytime" as const,
          order: 12,
        },
        {
          name: "Clean Vending Machine glass",
          frequency: "morning" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 13,
        },
        {
          name: "Inspect first few Touchless washes",
          frequency: "morning" as const,
          category: "Re-Wash" as const,
          weatherDependency: "anytime" as const,
          order: 14,
        },
        {
          name: "Inspect first few Feather-Touch washes",
          frequency: "morning" as const,
          category: "Re-Wash" as const,
          weatherDependency: "anytime" as const,
          order: 15,
        },
        {
          name: "Sweep site and dispose of dirt",
          frequency: "morning" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 16,
        },

        // Evening Tasks
        {
          name: "Check Equipment Room & Automatic washes",
          frequency: "evening" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 1,
          notes: "Quick visual inspection"
        },
        {
          name: "Check & Clean Site, Vacuum Stations and Electric Chargers",
          frequency: "evening" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 2,
        },
        {
          name: "Check & Clean Self Serve bays",
          frequency: "evening" as const,
          category: "Self-Serve/Vacuum" as const,
          weatherDependency: "anytime" as const,
          order: 3,
          notes: "Including brush holder"
        },
        {
          name: "Sweep site and dispose of dirt",
          frequency: "evening" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 4,
        },
        {
          name: "Empty trash cans",
          frequency: "evening" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 5,
        },
        {
          name: "Organize Vacuum and Self-Serve hoses",
          frequency: "evening" as const,
          category: "Self-Serve/Vacuum" as const,
          weatherDependency: "anytime" as const,
          order: 6,
        },
        {
          name: "Close Automatic Doors",
          frequency: "evening" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 7,
        },
        {
          name: "Turn on Alarm and lock doors",
          frequency: "evening" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 8,
        },

        // Weekly Tasks
        {
          name: "Check Vending Machine and fill products",
          frequency: "weekly" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 1,
        },
        {
          name: "Clean vacuum filters & empty debris pails",
          frequency: "weekly" as const,
          category: "Self-Serve/Vacuum" as const,
          weatherDependency: "anytime" as const,
          order: 2,
        },
        {
          name: "Drain Compressor",
          frequency: "weekly" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 3,
        },
        {
          name: "Check Level of Soap product",
          frequency: "weekly" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 4,
          notes: "Make report if they need replacing"
        },
        {
          name: "Check for paper jams in Automatic carwash",
          frequency: "weekly" as const,
          category: "Re-Wash" as const,
          weatherDependency: "anytime" as const,
          order: 5,
        },
        {
          name: "Test Self-Serve functions in each bay",
          frequency: "weekly" as const,
          category: "Self-Serve/Vacuum" as const,
          weatherDependency: "anytime" as const,
          order: 6,
          notes: "Make report if they need replacing"
        },
        {
          name: "Test Vacuum and Fragrance functionality",
          frequency: "weekly" as const,
          category: "Self-Serve/Vacuum" as const,
          weatherDependency: "anytime" as const,
          order: 7,
          notes: "Make report if they need replacing"
        },
        {
          name: "Wash Touchless Bay floors and walls",
          frequency: "weekly" as const,
          category: "Re-Wash" as const,
          weatherDependency: "not_rainy" as const,
          order: 8,
        },
        {
          name: "Wash Feather-Touch Bay floors and walls",
          frequency: "weekly" as const,
          category: "Re-Wash" as const,
          weatherDependency: "not_rainy" as const,
          order: 9,
        },

        // Monthly Tasks
        {
          name: "Wash parking lot",
          frequency: "monthly" as const,
          category: "Maintenance" as const,
          weatherDependency: "not_rainy" as const,
          order: 1,
        },
        {
          name: "Sweep Curbs",
          frequency: "monthly" as const,
          category: "Maintenance" as const,
          weatherDependency: "anytime" as const,
          order: 2,
        }
      ];

      console.log('Attempting to create initial tasks:', initialTasks.length);

      await Promise.all(initialTasks.map(task => storage.createTask(task)));
      console.log('Successfully created all initial tasks');

      res.status(201).json({ message: "Initial tasks created successfully" });
    } catch (error: any) {
      console.error("Error creating initial tasks:", error);
      res.status(500).json({
        message: "Failed to create initial tasks",
        error: error.message
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}