import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User as SelectUser } from "@shared/schema";

// Public user type that excludes sensitive fields
export type PublicUser = Omit<SelectUser, "password">;

// Helper function to sanitize user objects
function toPublicUser(user: SelectUser): PublicUser {
  const { password, ...publicUser } = user;
  return publicUser;
}

declare global {
  namespace Express {
    interface User extends PublicUser {}
  }
}

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  if (!stored || !stored.includes(".")) {
    return false;
  }
  const parts = stored.split(".");
  if (parts.length !== 2) {
    return false;
  }
  const [hashed, salt] = parts;
  if (!hashed || !salt) {
    return false;
  }
  try {
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
    return timingSafeEqual(hashedBuf, suppliedBuf);
  } catch (error: unknown) {
    console.error("Password comparison error:", error);
    return false;
  }
}

export function setupAuth(app: Express) {
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET!,
    resave: false,
    saveUninitialized: false,
    store: storage.sessionStore,
  };

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      console.log(`Login attempt for username: ${username}`);
      
      try {
        console.log("Attempting database authentication...");
        const user = await storage.getUserByUsername(username);
        console.log("Database user lookup successful:", !!user);
        
        if (!user || !(await comparePasswords(password, user.password))) {
          console.log("Database authentication failed - invalid credentials");
          return done(null, false);
        } else {
          console.log("Database authentication successful");
          return done(null, toPublicUser(user));
        }
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        console.log("Database unavailable, authentication failed", message);
        
        // Security: No fallback credentials in production
        if (process.env.NODE_ENV === "development" && process.env.AUTH_FALLBACK_ENABLED === "true") {
          console.log("Development fallback authentication enabled");
          
          if (username === "admin" && password === "admin123") {
            console.log("Using fallback admin authentication");
            const fallbackUser: PublicUser = {
              id: 1,
              username: "admin",
              role: "owner" as const,
            };
            return done(null, fallbackUser);
          }
          
          if (username === "staff1" && password === "staff123") {
            console.log("Using fallback staff authentication");
            const fallbackUser: PublicUser = {
              id: 2,
              username: "staff1",
              role: "staff" as const,
            };
            return done(null, fallbackUser);
          }
        }
        
        console.log("Authentication failed - database unavailable");
        return done(null, false);
      }
    }),
  );

  passport.serializeUser((user: Express.User, done) => done(null, user.id));
  passport.deserializeUser(async (id: number, done: (err: unknown, user?: Express.User | null) => void) => {
    try {
      const user = await storage.getUser(id);
      done(null, user ? toPublicUser(user) : null);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.log("Database unavailable for session:", message);
      
      // Security: No fallback users in production
      if (process.env.NODE_ENV === "development" && process.env.AUTH_FALLBACK_ENABLED === "true") {
        if (id === 1) {
          const fallbackUser: PublicUser = {
            id: 1,
            username: "admin",
            role: "owner" as const,
          };
          done(null, fallbackUser);
          return;
        } else if (id === 2) {
          const fallbackUser: PublicUser = {
            id: 2,
            username: "staff1",
            role: "staff" as const,
          };
          done(null, fallbackUser);
          return;
        }
      }
      
      done(null, null);
    }
  });

  app.post("/api/register", async (req, res, next) => {
    // Only allow registration if user is not logged in (first user) or is an owner
    if (req.isAuthenticated() && req.user.role !== "owner") {
      return res.status(403).send("Only owners can create new users");
    }

    const existingUser = await storage.getUserByUsername(req.body.username);
    if (existingUser) {
      return res.status(400).send("Username already exists");
    }

    // Set role as owner if it's the first user, otherwise staff
    const isFirstUser = (await storage.getUsers()).length === 0;

    const user = await storage.createUser({
      ...req.body,
      role: isFirstUser ? "owner" : "staff",
      password: await hashPassword(req.body.password),
    });

    const publicUser = toPublicUser(user);

    // Don't automatically log in the new user if created by an owner
    if (req.isAuthenticated() && req.user.role === "owner") {
      res.status(201).json(publicUser);
    } else {
      // Only login for the first user or if no one is logged in
      req.login(publicUser, (err) => {
        if (err) return next(err);
        res.status(201).json(publicUser);
      });
    }
  });

  app.post("/api/login", (req, res, next) => {
    console.log("Login route hit with credentials:", req.body.username);
    
    passport.authenticate("local", (err: unknown, user: Express.User | false | undefined, info?: { message?: string }) => {
      console.log("Passport authentication result:", { err: !!err, user: !!user, info });
      
      if (err) {
        const message = err instanceof Error ? err.message : "Authentication error";
        console.log("Authentication error occurred:", message);
        return res.status(500).json({ message });
      }
      
      if (!user) {
        console.log("Authentication failed - no user returned");
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      console.log("Authentication successful for user:", user.username);
      req.login(user, (loginErr) => {
        if (loginErr) {
          console.log("Login session error:", loginErr);
          return res.status(500).json({ message: "Session error" });
        }
        res.status(200).json(user);
      });
    })(req, res, next);
  });

  app.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    res.json(req.user);
  });
}