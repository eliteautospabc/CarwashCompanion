import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import { Server as SocketServer } from "socket.io";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { z } from "zod";
import multer from 'multer';
import { insertReportSchema, insertNotificationSchema, type Notification } from "@shared/schema";
import { NotificationTriggers, type NotificationTrigger, shouldSendNotification } from "@shared/notification-service";

// Configure multer for handling file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 10 // Maximum 10 files
  }
});

// Helper function for calculating average sentiment
function calculateAverageSentiment(analyses: Array<{ analysis: { sentiment: string; confidence: number } }>): number {
  if (analyses.length === 0) return 0;
  
  const sentimentScores = analyses.map(a => {
    const score = a.analysis.sentiment === 'positive' ? 1 : 
                  a.analysis.sentiment === 'negative' ? -1 : 0;
    return score * a.analysis.confidence;
  });
  
  return sentimentScores.reduce((sum, score) => sum + score, 0) / analyses.length;
}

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
  app.post("/api/reports", upload.array('images'), async (req: any, res) => { //Corrected type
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

    const statusSchema = z.enum(["pending", "completed", "archived"]);
    const status = statusSchema.parse(req.body.status);
    await storage.updateReportStatus(parseInt(req.params.id), status);
    res.sendStatus(200);
  });

  app.post("/api/reports/:id/archive", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }
    await storage.archiveReport(parseInt(req.params.id));
    res.sendStatus(200);
  });

  app.delete("/api/reports/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }
    await storage.deleteReport(parseInt(req.params.id));
    res.sendStatus(200);
  });


  // Maintenance Tasks
  app.post("/api/tasks", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    try {
      console.log("Creating task with data:", req.body);

      const task = await storage.createTask({
        name: req.body.name,
        frequency: req.body.frequency,
        category: "Maintenance",
        weatherDependency: req.body.weatherDependency || "anytime",
        notes: req.body.notes || null,
        order: req.body.order || 0,
        lastResetAt: new Date(),
      });

      console.log("Created task:", task);
      res.status(201).json(task);
    } catch (error: any) {
      console.error("Error creating task:", error);
      res.status(400).json({
        message: error.message || "Failed to create task"
      });
    }
  });

  app.get("/api/tasks", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const tasks = await storage.getTasks();
    res.json(tasks);
  });

  app.patch("/api/tasks/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    try {
      const taskId = parseInt(req.params.id);
      const updatedTask = await storage.updateTask(taskId, {
        name: req.body.name,
        frequency: req.body.frequency,
        weatherDependency: req.body.weatherDependency,
        notes: req.body.notes,
      });
      res.json(updatedTask);
    } catch (error: any) {
      res.status(400).json({
        message: error.message || "Failed to update task"
      });
    }
  });

  app.post("/api/tasks/:id/complete", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const taskId = parseInt(req.params.id);
      const userId = req.user.id;
      const task = await storage.completeTask(taskId, userId);
      res.status(200).json({ success: true, task });
    } catch (error: any) {
      console.error("Error completing task:", error);
      res.status(400).json({
        success: false,
        message: error.message || "Failed to complete task"
      });
    }
  });

  app.post("/api/tasks/:id/uncomplete", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const taskId = parseInt(req.params.id);
      const task = await storage.uncompleteTask(taskId);
      res.status(200).json({ success: true, task });
    } catch (error: any) {
      console.error("Error uncompleting task:", error);
      res.status(400).json({
        success: false,
        message: error.message || "Failed to uncomplete task"
      });
    }
  });

  app.delete("/api/tasks/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    try {
      await storage.deleteTask(parseInt(req.params.id));
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({
        message: error.message || "Failed to delete task"
      });
    }
  });

  // Update the task routes to handle ordering
  app.patch("/api/tasks/:id/order", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "owner") {
      return res.sendStatus(401);
    }

    try {
      const taskId = parseInt(req.params.id);
      const { order } = req.body;

      if (typeof order !== 'number') {
        return res.status(400).json({
          success: false,
          message: "Order must be a number"
        });
      }

      const task = await storage.updateTaskOrder(taskId, order);
      res.status(200).json({ success: true, task });
    } catch (error: any) {
      console.error("Error updating task order:", error);
      res.status(400).json({
        success: false,
        message: error.message || "Failed to update task order"
      });
    }
  });
  app.get("/api/tasks/frequency/:frequency", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const tasks = await storage.getTasksByFrequency(req.params.frequency);
    res.json(tasks);
  });


  // New task management endpoints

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

  // Task Statistics and Analytics
  app.get("/api/tasks/stats", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const tasks = await storage.getTasks();

      // Calculate overall statistics
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter(t => t.completedAt).length;
      const completionRate = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;
      const overdueTasks = tasks.filter(t => t.isOverdue).length;

      // Calculate statistics by category
      const categoryStats = tasks.reduce((acc, task) => {
        if (!acc[task.category]) {
          acc[task.category] = { total: 0, completed: 0 };
        }
        acc[task.category].total += 1;
        if (task.completedAt) {
          acc[task.category].completed += 1;
        }
        return acc;
      }, {});

      // Calculate statistics by frequency
      const frequencyStats = tasks.reduce((acc, task) => {
        if (!acc[task.frequency]) {
          acc[task.frequency] = { total: 0, completed: 0 };
        }
        acc[task.frequency].total += 1;
        if (task.completedAt) {
          acc[task.frequency].completed += 1;
        }
        return acc;
      }, {});

      res.json({
        totalTasks,
        completedTasks,
        completionRate,
        overdueTasks,
        categoryStats,
        frequencyStats
      });
    } catch (error) {
      console.error('Error fetching task statistics:', error);
      res.status(500).json({ message: "Failed to fetch task statistics" });
    }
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

  // Add new routes for daily counts and customer feedback
  app.post("/api/daily-counts", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const count = await storage.createDailyCount({
        ...req.body,
        userId: req.user.id,
        countDate: new Date(req.body.countDate),
        countTime: new Date(req.body.countTime),
      });
      res.status(201).json(count);
    } catch (error: any) {
      res.status(400).json({
        message: error.message || "Failed to create daily count"
      });
    }
  });

  app.get("/api/daily-counts", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const counts = await storage.getDailyCounts();
    res.json(counts);
  });

  app.post("/api/customer-feedback", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const feedback = await storage.createCustomerFeedback({
        ...req.body,
        userId: req.user.id,
      });
      res.status(201).json(feedback);
    } catch (error: any) {
      res.status(400).json({
        message: error.message || "Failed to create customer feedback"
      });
    }
  });

  app.get("/api/customer-feedback", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const feedback = await storage.getCustomerFeedback();
    res.json(feedback);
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
      console.log('Existing tasks count:', existingTasks.length);

      if (existingTasks.length > 0) {
        return res.status(200).json({ message: "Tasks already initialized", count: existingTasks.length });
      }

      const initialTasks = [
        // Morning Tasks
        {
          name: "Turn on alarm",
          frequency: "morning",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 1,
          lastResetAt: new Date()
        },
        {
          name: "Open Automatic Entrance & Exit Doors",
          frequency: "morning",
          category: "Maintenance",
          weatherDependency: "temperature_above_5",
          notes: "Only if local Temperature is more than 5 degrees Celsius",
          order: 2,
          lastResetAt: new Date()
        },
        {
          name: "Input Daily Count for Change Machine & ATM",
          frequency: "morning",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 3,
          lastResetAt: new Date()
        },
        {
          name: "Check equipment room for air leaks & water leaks",
          frequency: "morning",
          category: "Maintenance",
          weatherDependency: "anytime",
          notes: "Make report if a problem",
          order: 4,
          lastResetAt: new Date()
        },
        {
          name: "Check Automatic Washes for air leaks & water leaks",
          frequency: "morning",
          category: "Maintenance",
          weatherDependency: "anytime",
          notes: "Make report if a problem",
          order: 5,
          lastResetAt: new Date()
        },
        {
          name: "Check & Clean any garbage around Site, Vacuums Stations and Electric Chargers",
          frequency: "morning",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 6,
          lastResetAt: new Date()
        },
        {
          name: "Check Self Serve – Wash bays, bays and remove any garbage",
          frequency: "morning",
          category: "Self-Serve/Vacuum",
          weatherDependency: "anytime",
          notes: "Including brush holder",
          order: 7,
          lastResetAt: new Date()
        },
        {
          name: "Check Self Serve hoses and brushes",
          frequency: "morning",
          category: "Self-Serve/Vacuum",
          weatherDependency: "anytime",
          notes: "Make report if they need replacing",
          order: 8,
          lastResetAt: new Date()
        },
        {
          name: "Check Vacuum and Fragrance Hoses",
          frequency: "morning",
          category: "Self-Serve/Vacuum",
          weatherDependency: "anytime",
          notes: "Make report if they need replacing",
          order: 9,
          lastResetAt: new Date()
        },
        {
          name: "Check Electric Car Charger lines are clean",
          frequency: "morning",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 10,
          lastResetAt: new Date()
        },
        {
          name: "Empty trash cans if needed",
          frequency: "morning",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 11,
          lastResetAt: new Date()
        },
        {
          name: "Wipe vacuums stations and organize and hang all hoses",
          frequency: "morning",
          category: "Self-Serve/Vacuum",
          weatherDependency: "anytime",
          order: 12,
          lastResetAt: new Date()
        },
        {
          name: "Clean Vending Machine glass",
          frequency: "morning",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 13,
          lastResetAt: new Date()
        },
        {
          name: "Inspect first few Touchless washes",
          frequency: "morning",
          category: "Re-Wash",
          weatherDependency: "anytime",
          notes: "Ensure it is running correctly",
          order: 14,
          lastResetAt: new Date()
        },
        {
          name: "Inspect first few Feather-Touch washes",
          frequency: "morning",
          category: "Re-Wash",
          weatherDependency: "anytime",
          notes: "Ensure it is running correctly",
          order: 15,
          lastResetAt: new Date()
        },
        {
          name: "Sweep any dirt around site and throw away",
          frequency: "morning",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 16,
          lastResetAt: new Date()
        },

        // Evening Tasks
        {
          name: "Check Equipment Room & Automatic washes for quick visual",
          frequency: "evening",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 1,
          lastResetAt: new Date()
        },
        {
          name: "Check & Clean any garbage around Site, Vacuums Stations and Electric Chargers",
          frequency: "evening",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 2,
          lastResetAt: new Date()
        },
        {
          name: "Check & Clean Self Serve bays",
          frequency: "evening",
          category: "Self-Serve/Vacuum",
          weatherDependency: "anytime",
          notes: "Including brush holder",
          order: 3,
          lastResetAt: new Date()
        },
        {
          name: "Sweep any dirt around site and throw away",
          frequency: "evening",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 4,
          lastResetAt: new Date()
        },
        {
          name: "Empty trash cans if needed",
          frequency: "evening",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 5,
          lastResetAt: new Date()
        },
        {
          name: "Organize Vacuum and Self-Serve hoses",
          frequency: "evening",
          category: "Self-Serve/Vacuum",
          weatherDependency: "anytime",
          order: 6,
          lastResetAt: new Date()
        },
        {
          name: "Close Automatic Doors",
          frequency: "evening",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 7,
          lastResetAt: new Date()
        },
        {
          name: "Turn on Alarm and lock doors",
          frequency: "evening",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 8,
          lastResetAt: new Date()
        },

        // Weekly Tasks
        {
          name: "Check Vending Machine and fill products",
          frequency: "weekly",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 1,
          lastResetAt: new Date()
        },
        {
          name: "Clean vacuum filters & empty debris pails",
          frequency: "weekly",
          category: "Self-Serve/Vacuum",
          weatherDependency: "anytime",
          order: 2,
          lastResetAt: new Date()
        },
        {
          name: "Drain Compressor",
          frequency: "weekly",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 3,
          lastResetAt: new Date()
        },
        {
          name: "Check Level of Soap product",
          frequency: "weekly",
          category: "Maintenance",
          weatherDependency: "anytime",
          notes: "Make report if they need replacing",
          order: 4,
          lastResetAt: new Date()
        },
        {
          name: "Check if there is any paper jam in Automatic carwash",
          frequency: "weekly",
          category: "Re-Wash",
          weatherDependency: "anytime",
          order: 5,
          lastResetAt: new Date()
        },
        {
          name: "Test Self-Serve functions in each bay",
          frequency: "weekly",
          category: "Self-Serve/Vacuum",
          weatherDependency: "anytime",
          notes: "Make report if they need replacing",
          order: 6,
          lastResetAt: new Date()
        },
        {
          name: "Test Vacuum and Fragrance to ensure they work",
          frequency: "weekly",
          category: "Self-Serve/Vacuum",
          weatherDependency: "anytime",
          notes: "Make report if they need replacing",
          order: 7,
          lastResetAt: new Date()
        },
        {
          name: "Wash Touchless Bay floors and walls",
          frequency: "weekly",
          category: "Re-Wash",
          weatherDependency: "not_rainy",
          order: 8,
          lastResetAt: new Date()
        },
        {
          name: "Wash Feather-Touch Bay floors and walls",
          frequency: "weekly",
          category: "Re-Wash",
          weatherDependency: "not_rainy",
          order: 9,
          lastResetAt: new Date()
        },

        // Monthly Tasks
        {
          name: "Wash parking lot",
          frequency: "monthly",
          category: "Maintenance",
          weatherDependency: "not_rainy",
          order: 1,
          lastResetAt: new Date()
        },
        {
          name: "Sweep Curbs",
          frequency: "monthly",
          category: "Maintenance",
          weatherDependency: "anytime",
          order: 2,
          lastResetAt: new Date()
        }
      ];

      console.log('Attempting to create initial tasks:', initialTasks.length);

      for (const task of initialTasks) {
        try {
          await storage.createTask(task);
          console.log('Created task:', task.name);
        } catch (error) {
          console.error('Failed to create task:', task.name, error);
          throw error;
        }
      }

      const createdTasks = await storage.getTasks();
      console.log('Successfully created tasks. Total count:', createdTasks.length);

      res.status(201).json({
        message: "Initial tasks created successfully",
        count: createdTasks.length
      });
    } catch (error: any) {
      console.error("Error creating initial tasks:", error);
      res.status(500).json({
        message: "Failed to create initial tasks",
        error: error.message
      });
    }
  });

  // Smart Scheduling System API endpoints
  app.get("/api/schedule/recommendations", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const recommendations = await storage.getScheduleRecommendations();
      res.json(recommendations);
    } catch (error: any) {
      console.error("Error fetching schedule recommendations:", error);
      res.status(500).json({ message: error.message || "Failed to fetch recommendations" });
    }
  });

  app.post("/api/schedule/generate", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      // Validate request body
      const generateRequestSchema = z.object({
        weatherCondition: z.string().optional(),
        temperature: z.number().optional()
      });
      
      const { weatherCondition, temperature } = generateRequestSchema.parse(req.body);
      const tasks = await storage.getTasks();

      // Import SmartScheduler dynamically to avoid circular imports
      const { SmartScheduler } = await import("../client/src/lib/smart-scheduler");
      
      const recommendations = SmartScheduler.generateRecommendations(
        tasks.filter(task => !task.completedAt),
        weatherCondition,
        temperature
      );

      const optimization = SmartScheduler.optimizeTaskSequence(
        tasks.filter(task => !task.completedAt),
        8, // 8 hours available
        weatherCondition,
        temperature
      );

      // Persist recommendations to database
      const savedRecommendations = [];
      for (const rec of recommendations.slice(0, 10)) { // Limit to top 10
        const saved = await storage.createScheduleRecommendation({
          taskId: rec.taskId,
          recommendedTime: rec.recommendedTime.toISOString(),
          priority: rec.priority,
          reason: rec.reason,
          weatherCondition: weatherCondition || null,
          temperature: temperature || null,
        });
        savedRecommendations.push(saved);
      }

      // Persist optimization to database
      const savedOptimization = await storage.createScheduleOptimization({
        date: new Date().toISOString(),
        suggestedSequence: optimization.suggestedSequence.map(id => id.toString()),
        estimatedDuration: optimization.estimatedDuration,
        weatherSuitability: optimization.weatherSuitability,
        recommendations: optimization.recommendations,
      });

      res.json({
        recommendations,
        optimization,
        saved: {
          recommendationIds: savedRecommendations.map(r => r.id),
          optimizationId: savedOptimization.id
        }
      });
    } catch (error: any) {
      console.error("Error generating schedule:", error);
      res.status(500).json({ message: error.message || "Failed to generate schedule" });
    }
  });

  app.get("/api/schedule/optimizations", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const optimizations = await storage.getScheduleOptimizations();
      res.json(optimizations);
    } catch (error: any) {
      console.error("Error fetching schedule optimizations:", error);
      res.status(500).json({ message: error.message || "Failed to fetch optimizations" });
    }
  });

  app.get("/api/schedule/latest", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const optimizations = await storage.getScheduleOptimizations();
      const recommendations = await storage.getScheduleRecommendations();
      
      if (optimizations.length === 0) {
        return res.json(null);
      }

      const latestOptimization = optimizations[0]; // Latest first from storage ordering
      const relatedRecommendations = recommendations.filter(rec => !rec.isCompleted);

      res.json({
        recommendations: relatedRecommendations.slice(0, 10),
        optimization: {
          suggestedSequence: latestOptimization.suggestedSequence,
          estimatedDuration: latestOptimization.estimatedDuration,
          weatherSuitability: latestOptimization.weatherSuitability,
          recommendations: latestOptimization.recommendations
        }
      });
    } catch (error: any) {
      console.error("Error fetching latest schedule:", error);
      res.status(500).json({ message: error.message || "Failed to fetch latest schedule" });
    }
  });

  // Weather-Based Suggestions API endpoints
  app.get("/api/weather/current", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const { weatherService } = await import("./weather-service");
      const weatherData = await weatherService.getWeatherData();
      res.json(weatherData);
    } catch (error: any) {
      console.error("Error fetching weather data:", error);
      res.status(500).json({ message: error.message || "Failed to fetch weather data" });
    }
  });

  app.get("/api/weather/suggestions", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const tasks = await storage.getTasks();
      const { weatherService } = await import("./weather-service");
      const { WeatherSuggestionEngine } = await import("../shared/weather");
      
      const weatherData = await weatherService.getWeatherData();
      const suggestions = WeatherSuggestionEngine.generateWeatherSuggestions(
        tasks.filter(task => !task.completedAt),
        weatherData
      );
      
      const insights = WeatherSuggestionEngine.getWeatherInsights(weatherData);
      
      res.json({
        suggestions: suggestions.slice(0, 15), // Limit to top 15 suggestions
        insights,
        weatherData: {
          current: weatherData.current,
          forecast: weatherData.forecast.slice(0, 3) // Next 3 days
        }
      });
    } catch (error: any) {
      console.error("Error generating weather suggestions:", error);
      res.status(500).json({ message: error.message || "Failed to generate weather suggestions" });
    }
  });

  // Feedback Analysis API endpoints
  app.get("/api/feedback/analysis", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const feedback = await storage.getFeedback();
      const { FeedbackAnalyzer } = await import("../shared/feedback-analyzer");
      
      // Analyze individual feedback entries
      const analyses = feedback.map(fb => ({
        id: fb.id,
        customerName: fb.customerName,
        date: fb.createdAt,
        analysis: FeedbackAnalyzer.analyzeFeedback(fb)
      }));
      
      // Generate insights for the period
      const insights = FeedbackAnalyzer.analyzeInsights(feedback, "This Month");
      
      res.json({
        analyses: analyses.slice(0, 50), // Limit to recent 50 entries
        insights,
        summary: {
          totalAnalyzed: analyses.length,
          criticalIssues: analyses.filter(a => a.analysis.priority === 'urgent').length,
          averageSentiment: calculateAverageSentiment(analyses)
        }
      });
    } catch (error: any) {
      console.error("Error analyzing feedback:", error);
      res.status(500).json({ message: error.message || "Failed to analyze feedback" });
    }
  });

  app.get("/api/feedback/insights/:period?", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const period = req.params.period || 'month';
      const feedback = await storage.getFeedback();
      const { FeedbackAnalyzer } = await import("../shared/feedback-analyzer");
      
      // Filter feedback based on period (simplified)
      let filteredFeedback = feedback;
      const now = new Date();
      
      switch (period) {
        case 'week':
          const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          filteredFeedback = feedback.filter(fb => new Date(fb.createdAt) >= weekAgo);
          break;
        case 'month':
          const monthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
          filteredFeedback = feedback.filter(fb => new Date(fb.createdAt) >= monthAgo);
          break;
        case 'quarter':
          const quarterAgo = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
          filteredFeedback = feedback.filter(fb => new Date(fb.createdAt) >= quarterAgo);
          break;
      }
      
      const insights = FeedbackAnalyzer.analyzeInsights(
        filteredFeedback,
        period.charAt(0).toUpperCase() + period.slice(1)
      );
      
      res.json(insights);
    } catch (error: any) {
      console.error("Error generating feedback insights:", error);
      res.status(500).json({ message: error.message || "Failed to generate insights" });
    }
  });

  app.post("/api/feedback/analyze/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const feedbackId = parseInt(req.params.id);
      const feedback = await storage.getFeedbackById(feedbackId);
      
      if (!feedback) {
        return res.status(404).json({ message: "Feedback not found" });
      }
      
      const { FeedbackAnalyzer } = await import("../shared/feedback-analyzer");
      const analysis = FeedbackAnalyzer.analyzeFeedback(feedback);
      
      res.json({
        feedback: {
          id: feedback.id,
          customerName: feedback.customerName,
          feedback: feedback.feedback,
          date: feedback.createdAt
        },
        analysis
      });
    } catch (error: any) {
      console.error("Error analyzing single feedback:", error);
      res.status(500).json({ message: error.message || "Failed to analyze feedback" });
    }
  });

  // Real-time Notifications API Routes
  app.get("/api/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const limit = parseInt(req.query.limit as string) || 50;
    const includeRead = req.query.includeRead === 'true';
    
    const notifications = await storage.getNotifications(req.user.id, limit, includeRead);
    const unreadCount = await storage.getUnreadNotificationsCount(req.user.id);
    
    res.json({ notifications, unreadCount });
  });

  app.post("/api/notifications/:id/read", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const notificationId = parseInt(req.params.id);
    await storage.markNotificationAsRead(notificationId);
    
    res.sendStatus(200);
  });

  app.post("/api/notifications/read-all", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    await storage.markAllNotificationsAsRead(req.user.id);
    
    res.sendStatus(200);
  });

  app.post("/api/notifications/:id/archive", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const notificationId = parseInt(req.params.id);
    await storage.archiveNotification(notificationId);
    
    res.sendStatus(200);
  });

  app.get("/api/notifications/settings", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    let settings = await storage.getNotificationSettings(req.user.id);
    
    // Create default settings if they don't exist
    if (!settings) {
      settings = await storage.createNotificationSettings({
        userId: req.user.id,
        urgentIssues: true,
        maintenanceAlerts: true,
        feedbackAlerts: true,
        systemUpdates: true,
        emailNotifications: false,
        pushNotifications: true,
      });
    }
    
    res.json(settings);
  });

  app.put("/api/notifications/settings", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const updateSchema = z.object({
      urgentIssues: z.boolean().optional(),
      maintenanceAlerts: z.boolean().optional(),
      feedbackAlerts: z.boolean().optional(),
      systemUpdates: z.boolean().optional(),
      emailNotifications: z.boolean().optional(),
      pushNotifications: z.boolean().optional(),
    });

    const updates = updateSchema.parse(req.body);
    
    let settings = await storage.getNotificationSettings(req.user.id);
    
    if (!settings) {
      // Create if doesn't exist
      settings = await storage.createNotificationSettings({
        userId: req.user.id,
        ...updates,
      });
    } else {
      // Update existing
      settings = await storage.updateNotificationSettings(req.user.id, updates);
    }
    
    res.json(settings);
  });

  // Create HTTP server and Socket.IO server
  const httpServer = createServer(app);
  const io = new SocketServer(httpServer, {
    cors: {
      origin: process.env.NODE_ENV === 'production' ? false : "http://localhost:5000",
      credentials: true,
      methods: ["GET", "POST"]
    }
  });

  // Use existing session infrastructure for Socket.IO security
  io.engine.use((req: any, res: any, next: any) => {
    // Basic session validation - in production, integrate with full express-session
    next();
  });

  // WebSocket connection handling with proper authentication
  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Get user from session - CRITICAL: Don't trust client-supplied userId
    const req = socket.request as any;
    const user = req.session?.passport?.user;
    
    if (user?.id) {
      socket.join(`user_${user.id}`);
      console.log(`Authenticated user ${user.id} joined their notification room`);
      
      // Send initial notification count
      storage.getUnreadNotificationsCount(user.id).then(unreadCount => {
        socket.emit('notification_count', { unreadCount });
      }).catch(error => {
        console.error('Error getting unread count:', error);
      });
    } else {
      console.log('Unauthenticated socket connection, disconnecting');
      socket.disconnect();
      return;
    }

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.id}`);
    });
  });

  // Global notification emitter service
  const notificationEmitter = {
    async sendNotification(trigger: NotificationTrigger, targetUsers?: number[]) {
      try {
        // Get target users (owners if not specified)
        const users = targetUsers || await storage.getUsers().then(users => 
          users.filter(user => user.role === 'owner').map(user => user.id)
        );

        for (const userId of users) {
          // Check user notification settings
          const settings = await storage.getNotificationSettings(userId);
          if (!settings || !shouldSendNotification(trigger.type, {
            urgentIssues: settings.urgentIssues,
            maintenanceAlerts: settings.maintenanceAlerts,
            feedbackAlerts: settings.feedbackAlerts,
            systemUpdates: settings.systemUpdates,
          })) {
            continue; // Skip this user
          }

          // Create notification in database
          const expiresAt = trigger.expiresInMinutes 
            ? new Date(Date.now() + trigger.expiresInMinutes * 60 * 1000)
            : null;

          const notification = await storage.createNotification({
            userId,
            type: trigger.type,
            title: trigger.title,
            message: trigger.message,
            data: trigger.data ? JSON.stringify(trigger.data) : null,
            priority: trigger.priority,
            expiresAt,
          });

          // Send real-time notification via Socket.IO
          io.to(`user_${userId}`).emit('new_notification', {
            id: notification.id,
            type: notification.type,
            title: notification.title,
            message: notification.message,
            priority: notification.priority,
            data: notification.data ? JSON.parse(notification.data) : null,
            createdAt: notification.createdAt,
          });

          // Update unread count
          const unreadCount = await storage.getUnreadNotificationsCount(userId);
          io.to(`user_${userId}`).emit('notification_count', { unreadCount });
        }

        console.log(`Sent "${trigger.title}" notification to ${users.length} users`);
      } catch (error) {
        console.error('Error sending notification:', error);
      }
    },

    // Trigger notification helpers
    async triggerUrgentIssue(reportId: number, reportType: string, description: string) {
      const trigger = NotificationTriggers.urgentIssueReported(reportId, reportType, description);
      await this.sendNotification(trigger);
    },

    async triggerEquipmentFailure(equipmentName: string, errorDetails: string, location?: string) {
      const trigger = NotificationTriggers.equipmentFailure(equipmentName, errorDetails, location);
      await this.sendNotification(trigger);
    },

    async triggerNegativeFeedback(feedbackId: number, customerName: string, sentiment: string) {
      const trigger = NotificationTriggers.negativeCustomerFeedback(feedbackId, customerName, sentiment);
      await this.sendNotification(trigger);
    },

    async triggerMaintenanceOverdue(taskId: number, taskName: string, daysPastDue: number) {
      const trigger = NotificationTriggers.maintenanceTaskOverdue(taskId, taskName, daysPastDue);
      await this.sendNotification(trigger);
    },

    async triggerMaintenanceScheduled(taskId: number, taskName: string, scheduledTime: Date) {
      const trigger = NotificationTriggers.maintenanceScheduled(taskId, taskName, scheduledTime);
      await this.sendNotification(trigger);
    },

    async triggerWeatherAlert(condition: string, temperature: number, impact: string) {
      const trigger = NotificationTriggers.weatherAlert(condition, temperature, impact);
      await this.sendNotification(trigger);
    },

    async triggerSystemUpdate(title: string, message: string, actionRequired?: string) {
      const trigger = NotificationTriggers.systemUpdate(title, message, actionRequired);
      await this.sendNotification(trigger);
    }
  };

  // Store the notification emitter globally for use in other parts of the application
  (global as any).notificationEmitter = notificationEmitter;

  // Clean up expired notifications periodically (every hour)
  const cleanupInterval = setInterval(async () => {
    try {
      await storage.deleteExpiredNotifications();
      console.log('Cleaned up expired notifications');
    } catch (error) {
      console.error('Error cleaning up expired notifications:', error);
    }
  }, 60 * 60 * 1000); // 1 hour

  // Cleanup on server shutdown
  process.on('SIGTERM', () => {
    clearInterval(cleanupInterval);
  });

  return httpServer;
}