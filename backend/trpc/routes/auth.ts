import * as z from "zod";

import { createTRPCRouter, publicProcedure, protectedProcedure } from "../create-context";

const users = new Map<string, {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  avatar: string;
  level: number;
  gender: "male" | "female";
  isVip: boolean;
  vipLevel: number;
  coins: number;
  diamonds: number;
  followers: number;
  following: number;
  friends: number;
  visitors: number;
  bio: string;
  isAdmin: boolean;
  isAgency: boolean;
  agencyName: string;
  specialId: string;
  frameUrl: string;
  entryEffect: string;
  createdAt: number;
  lastLogin: number;
  isBanned: boolean;
  banReason: string;
}>();

const sessions = new Map<string, { userId: string; createdAt: number; expiresAt: number }>();

function generateId(): string {
  return `u_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function generateSessionToken(userId: string, isAdmin: boolean): string {
  const payload = { userId, isAdmin, exp: Date.now() + 30 * 24 * 60 * 60 * 1000 };
  return btoa(JSON.stringify(payload));
}

function simpleHash(password: string): string {
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    const char = password.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return `hashed_${Math.abs(hash).toString(36)}_${password.length}`;
}

const defaultAdmin = {
  id: "u_admin",
  name: "Admin",
  email: "admin@app.com",
  passwordHash: simpleHash("admin123"),
  avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face",
  level: 99,
  gender: "male" as const,
  isVip: true,
  vipLevel: 4,
  coins: 999999,
  diamonds: 99999,
  followers: 100000,
  following: 0,
  friends: 0,
  visitors: 0,
  bio: "Platform Administrator",
  isAdmin: true,
  isAgency: false,
  agencyName: "",
  specialId: "000000001",
  frameUrl: "",
  entryEffect: "",
  createdAt: Date.now(),
  lastLogin: Date.now(),
  isBanned: false,
  banReason: "",
};
users.set(defaultAdmin.id, defaultAdmin);

export const authRouter = createTRPCRouter({
  register: publicProcedure
    .input(
      z.object({
        name: z.string().min(2).max(30),
        email: z.string().email(),
        password: z.string().min(6).max(100),
        gender: z.enum(["male", "female"]),
      })
    )
    .mutation(({ input }) => {
      const existing = Array.from(users.values()).find((u) => u.email === input.email);
      if (existing) {
        throw new Error("Email already registered");
      }

      const id = generateId();
      const user = {
        id,
        name: input.name,
        email: input.email,
        passwordHash: simpleHash(input.password),
        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(input.name)}&size=150&background=FF2D55&color=fff`,
        level: 1,
        gender: input.gender,
        isVip: false,
        vipLevel: 0,
        coins: 100,
        diamonds: 0,
        followers: 0,
        following: 0,
        friends: 0,
        visitors: 0,
        bio: "",
        isAdmin: false,
        isAgency: false,
        agencyName: "",
        specialId: "",
        frameUrl: "",
        entryEffect: "",
        createdAt: Date.now(),
        lastLogin: Date.now(),
        isBanned: false,
        banReason: "",
      };

      users.set(id, user);
      const token = generateSessionToken(id, false);
      console.log("[Auth] New user registered:", id, input.name);

      return {
        token,
        user: {
          id: user.id,
          name: user.name,
          avatar: user.avatar,
          level: user.level,
          gender: user.gender,
          isVip: user.isVip,
          vipLevel: user.vipLevel,
          coins: user.coins,
          diamonds: user.diamonds,
          followers: user.followers,
          following: user.following,
          friends: user.friends,
          visitors: user.visitors,
          bio: user.bio,
          isAdmin: user.isAdmin,
        },
      };
    }),

  login: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        password: z.string(),
      })
    )
    .mutation(({ input }) => {
      const user = Array.from(users.values()).find((u) => u.email === input.email);
      if (!user || user.passwordHash !== simpleHash(input.password)) {
        throw new Error("Invalid email or password");
      }

      if (user.isBanned) {
        throw new Error(`Account banned: ${user.banReason || "Contact support"}`);
      }

      user.lastLogin = Date.now();
      const token = generateSessionToken(user.id, user.isAdmin);
      console.log("[Auth] User logged in:", user.id, user.name);

      return {
        token,
        user: {
          id: user.id,
          name: user.name,
          avatar: user.avatar,
          level: user.level,
          gender: user.gender,
          isVip: user.isVip,
          vipLevel: user.vipLevel,
          coins: user.coins,
          diamonds: user.diamonds,
          followers: user.followers,
          following: user.following,
          friends: user.friends,
          visitors: user.visitors,
          bio: user.bio,
          isAdmin: user.isAdmin,
        },
      };
    }),

  me: protectedProcedure.query(({ ctx }) => {
    const user = users.get(ctx.userId);
    if (!user) {
      throw new Error("User not found");
    }
    return {
      id: user.id,
      name: user.name,
      avatar: user.avatar,
      level: user.level,
      gender: user.gender,
      isVip: user.isVip,
      vipLevel: user.vipLevel,
      coins: user.coins,
      diamonds: user.diamonds,
      followers: user.followers,
      following: user.following,
      friends: user.friends,
      visitors: user.visitors,
      bio: user.bio,
      isAdmin: user.isAdmin,
      specialId: user.specialId,
      isAgency: user.isAgency,
      agencyName: user.agencyName,
      frameUrl: user.frameUrl,
      entryEffect: user.entryEffect,
    };
  }),

  updateProfile: protectedProcedure
    .input(
      z.object({
        name: z.string().min(2).max(30).optional(),
        bio: z.string().max(200).optional(),
        avatar: z.string().url().optional(),
        gender: z.enum(["male", "female"]).optional(),
      })
    )
    .mutation(({ ctx, input }) => {
      const user = users.get(ctx.userId);
      if (!user) throw new Error("User not found");

      if (input.name !== undefined) user.name = input.name;
      if (input.bio !== undefined) user.bio = input.bio;
      if (input.avatar !== undefined) user.avatar = input.avatar;
      if (input.gender !== undefined) user.gender = input.gender;

      console.log("[Auth] Profile updated:", ctx.userId);
      return { success: true };
    }),
});

export { users };
