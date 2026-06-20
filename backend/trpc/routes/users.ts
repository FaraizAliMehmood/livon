import * as z from "zod";

import { createTRPCRouter, publicProcedure, protectedProcedure, adminProcedure } from "../create-context";
import { users } from "./auth";

export const usersRouter = createTRPCRouter({
  getById: publicProcedure
    .input(z.object({ userId: z.string() }))
    .query(({ input }) => {
      const user = users.get(input.userId);
      if (!user) throw new Error("User not found");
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
        specialId: user.specialId,
        isAgency: user.isAgency,
      };
    }),

  search: publicProcedure
    .input(z.object({ query: z.string().min(1) }))
    .query(({ input }) => {
      const results = Array.from(users.values())
        .filter((u) => u.name.toLowerCase().includes(input.query.toLowerCase()))
        .slice(0, 20)
        .map((u) => ({
          id: u.id,
          name: u.name,
          avatar: u.avatar,
          level: u.level,
          isVip: u.isVip,
        }));
      return results;
    }),

  list: adminProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(100).default(20),
        search: z.string().optional(),
      })
    )
    .query(({ input }) => {
      let allUsers = Array.from(users.values());
      if (input.search) {
        const q = input.search.toLowerCase();
        allUsers = allUsers.filter(
          (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.id.includes(q)
        );
      }
      const total = allUsers.length;
      const start = (input.page - 1) * input.limit;
      const items = allUsers.slice(start, start + input.limit).map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        avatar: u.avatar,
        level: u.level,
        gender: u.gender,
        isVip: u.isVip,
        vipLevel: u.vipLevel,
        coins: u.coins,
        diamonds: u.diamonds,
        isAdmin: u.isAdmin,
        isAgency: u.isAgency,
        isBanned: u.isBanned,
        createdAt: u.createdAt,
        lastLogin: u.lastLogin,
      }));

      return { items, total, page: input.page, totalPages: Math.ceil(total / input.limit) };
    }),

  updateCoins: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        amount: z.number(),
        reason: z.string().min(1),
      })
    )
    .mutation(({ input }) => {
      const user = users.get(input.userId);
      if (!user) throw new Error("User not found");

      user.coins += input.amount;
      if (user.coins < 0) user.coins = 0;

      console.log("[Admin] Updated coins for", input.userId, "by", input.amount, "reason:", input.reason);
      return { success: true, newBalance: user.coins };
    }),

  updateDiamonds: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        amount: z.number(),
        reason: z.string().min(1),
      })
    )
    .mutation(({ input }) => {
      const user = users.get(input.userId);
      if (!user) throw new Error("User not found");

      user.diamonds += input.amount;
      if (user.diamonds < 0) user.diamonds = 0;

      console.log("[Admin] Updated diamonds for", input.userId, "by", input.amount, "reason:", input.reason);
      return { success: true, newBalance: user.diamonds };
    }),

  banUser: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        reason: z.string().min(1),
      })
    )
    .mutation(({ input }) => {
      const user = users.get(input.userId);
      if (!user) throw new Error("User not found");
      if (user.isAdmin) throw new Error("Cannot ban an admin");

      user.isBanned = true;
      user.banReason = input.reason;
      console.log("[Admin] Banned user:", input.userId, "reason:", input.reason);
      return { success: true };
    }),

  unbanUser: adminProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(({ input }) => {
      const user = users.get(input.userId);
      if (!user) throw new Error("User not found");

      user.isBanned = false;
      user.banReason = "";
      console.log("[Admin] Unbanned user:", input.userId);
      return { success: true };
    }),

  setVip: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        vipLevel: z.number().min(0).max(4),
      })
    )
    .mutation(({ input }) => {
      const user = users.get(input.userId);
      if (!user) throw new Error("User not found");

      user.isVip = input.vipLevel > 0;
      user.vipLevel = input.vipLevel;
      console.log("[Admin] Set VIP level for", input.userId, "to", input.vipLevel);
      return { success: true };
    }),

  setAdmin: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        isAdmin: z.boolean(),
      })
    )
    .mutation(({ input }) => {
      const user = users.get(input.userId);
      if (!user) throw new Error("User not found");

      user.isAdmin = input.isAdmin;
      console.log("[Admin] Set admin for", input.userId, "to", input.isAdmin);
      return { success: true };
    }),

  setAgency: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        isAgency: z.boolean(),
        agencyName: z.string().optional(),
      })
    )
    .mutation(({ input }) => {
      const user = users.get(input.userId);
      if (!user) throw new Error("User not found");

      user.isAgency = input.isAgency;
      user.agencyName = input.agencyName ?? "";
      console.log("[Admin] Set agency for", input.userId, "to", input.isAgency);
      return { success: true };
    }),
});
