import * as z from "zod";

import { createTRPCRouter, publicProcedure, protectedProcedure, adminProcedure } from "../create-context";
import { users } from "./auth";

interface GiftRecord {
  id: string;
  name: string;
  icon: string;
  price: number;
  category: "popular" | "luxury" | "romantic" | "funny";
  isAnimated: boolean;
  svgaUrl: string;
  soundUrl: string;
  soundDuration: number;
  isActive: boolean;
  createdAt: number;
}

const gifts = new Map<string, GiftRecord>();

const defaultGifts: GiftRecord[] = [
  { id: "g1", name: "Rose", icon: "🌹", price: 1, category: "popular", isAnimated: false, svgaUrl: "", soundUrl: "", soundDuration: 0, isActive: true, createdAt: Date.now() },
  { id: "g2", name: "Heart", icon: "❤️", price: 5, category: "romantic", isAnimated: false, svgaUrl: "", soundUrl: "", soundDuration: 0, isActive: true, createdAt: Date.now() },
  { id: "g3", name: "Star", icon: "⭐", price: 10, category: "popular", isAnimated: false, svgaUrl: "", soundUrl: "", soundDuration: 0, isActive: true, createdAt: Date.now() },
  { id: "g4", name: "Diamond", icon: "💎", price: 100, category: "luxury", isAnimated: true, svgaUrl: "", soundUrl: "", soundDuration: 10, isActive: true, createdAt: Date.now() },
  { id: "g5", name: "Crown", icon: "👑", price: 500, category: "luxury", isAnimated: true, svgaUrl: "", soundUrl: "", soundDuration: 12, isActive: true, createdAt: Date.now() },
  { id: "g6", name: "Rocket", icon: "🚀", price: 1000, category: "luxury", isAnimated: true, svgaUrl: "", soundUrl: "", soundDuration: 15, isActive: true, createdAt: Date.now() },
  { id: "g7", name: "Kiss", icon: "💋", price: 20, category: "romantic", isAnimated: false, svgaUrl: "", soundUrl: "", soundDuration: 0, isActive: true, createdAt: Date.now() },
  { id: "g8", name: "Fire", icon: "🔥", price: 50, category: "popular", isAnimated: false, svgaUrl: "", soundUrl: "", soundDuration: 0, isActive: true, createdAt: Date.now() },
  { id: "g9", name: "Car", icon: "🏎️", price: 5000, category: "luxury", isAnimated: true, svgaUrl: "", soundUrl: "", soundDuration: 13, isActive: true, createdAt: Date.now() },
  { id: "g10", name: "Castle", icon: "🏰", price: 10000, category: "luxury", isAnimated: true, svgaUrl: "", soundUrl: "", soundDuration: 15, isActive: true, createdAt: Date.now() },
  { id: "g11", name: "Laugh", icon: "😂", price: 2, category: "funny", isAnimated: false, svgaUrl: "", soundUrl: "", soundDuration: 0, isActive: true, createdAt: Date.now() },
  { id: "g12", name: "Bouquet", icon: "💐", price: 200, category: "romantic", isAnimated: true, svgaUrl: "", soundUrl: "", soundDuration: 10, isActive: true, createdAt: Date.now() },
  { id: "g13", name: "Ring", icon: "💍", price: 2000, category: "romantic", isAnimated: true, svgaUrl: "", soundUrl: "", soundDuration: 12, isActive: true, createdAt: Date.now() },
  { id: "g14", name: "Yacht", icon: "🛥️", price: 20000, category: "luxury", isAnimated: true, svgaUrl: "", soundUrl: "", soundDuration: 15, isActive: true, createdAt: Date.now() },
  { id: "g15", name: "Planet", icon: "🪐", price: 50000, category: "luxury", isAnimated: true, svgaUrl: "", soundUrl: "", soundDuration: 14, isActive: true, createdAt: Date.now() },
];
defaultGifts.forEach((g) => gifts.set(g.id, g));

interface GiftTransaction {
  id: string;
  senderId: string;
  receiverId: string;
  giftId: string;
  giftName: string;
  giftIcon: string;
  giftPrice: number;
  count: number;
  totalValue: number;
  roomId: string;
  timestamp: number;
}

const giftTransactions: GiftTransaction[] = [];

export const giftsRouter = createTRPCRouter({
  list: publicProcedure
    .input(
      z.object({
        category: z.enum(["popular", "luxury", "romantic", "funny", "all"]).default("all"),
      }).optional()
    )
    .query(({ input }) => {
      let items = Array.from(gifts.values()).filter((g) => g.isActive);
      if (input?.category && input.category !== "all") {
        items = items.filter((g) => g.category === input.category);
      }
      return items.map((g) => ({
        id: g.id,
        name: g.name,
        icon: g.icon,
        price: g.price,
        category: g.category,
        isAnimated: g.isAnimated,
        svgaUrl: g.svgaUrl || undefined,
        soundUrl: g.soundUrl || undefined,
        soundDuration: g.soundDuration || undefined,
      }));
    }),

  send: protectedProcedure
    .input(
      z.object({
        giftId: z.string(),
        receiverId: z.string(),
        count: z.number().min(1).max(999),
        roomId: z.string().optional(),
      })
    )
    .mutation(({ ctx, input }) => {
      const sender = users.get(ctx.userId);
      if (!sender) throw new Error("Sender not found");

      const gift = gifts.get(input.giftId);
      if (!gift) throw new Error("Gift not found");

      const totalCost = gift.price * input.count;
      if (sender.coins < totalCost) throw new Error("Insufficient coins");

      const receiver = users.get(input.receiverId);
      if (!receiver) throw new Error("Receiver not found");

      sender.coins -= totalCost;
      const receiverDiamonds = Math.floor(totalCost * 0.6);
      receiver.diamonds += receiverDiamonds;

      const tx: GiftTransaction = {
        id: `gt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        senderId: ctx.userId,
        receiverId: input.receiverId,
        giftId: gift.id,
        giftName: gift.name,
        giftIcon: gift.icon,
        giftPrice: gift.price,
        count: input.count,
        totalValue: totalCost,
        roomId: input.roomId ?? "",
        timestamp: Date.now(),
      };
      giftTransactions.push(tx);

      console.log("[Gifts] Sent:", ctx.userId, "->", input.receiverId, gift.name, "x", input.count);
      return {
        success: true,
        transaction: tx,
        senderCoins: sender.coins,
        receiverDiamonds: receiver.diamonds,
      };
    }),

  create: adminProcedure
    .input(
      z.object({
        name: z.string().min(1).max(50),
        icon: z.string().min(1),
        price: z.number().min(1),
        category: z.enum(["popular", "luxury", "romantic", "funny"]),
        isAnimated: z.boolean(),
        svgaUrl: z.string().optional(),
        soundUrl: z.string().optional(),
        soundDuration: z.number().min(0).max(15).optional(),
      })
    )
    .mutation(({ input }) => {
      const id = `g_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const gift: GiftRecord = {
        id,
        name: input.name,
        icon: input.icon,
        price: input.price,
        category: input.category,
        isAnimated: input.isAnimated,
        svgaUrl: input.svgaUrl ?? "",
        soundUrl: input.soundUrl ?? "",
        soundDuration: input.soundDuration ?? 0,
        isActive: true,
        createdAt: Date.now(),
      };
      gifts.set(id, gift);
      console.log("[Admin] Created gift:", id, input.name);
      return gift;
    }),

  update: adminProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().min(1).max(50).optional(),
        icon: z.string().optional(),
        price: z.number().min(1).optional(),
        category: z.enum(["popular", "luxury", "romantic", "funny"]).optional(),
        isAnimated: z.boolean().optional(),
        svgaUrl: z.string().optional(),
        soundUrl: z.string().optional(),
        soundDuration: z.number().min(0).max(15).optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(({ input }) => {
      const gift = gifts.get(input.id);
      if (!gift) throw new Error("Gift not found");

      if (input.name !== undefined) gift.name = input.name;
      if (input.icon !== undefined) gift.icon = input.icon;
      if (input.price !== undefined) gift.price = input.price;
      if (input.category !== undefined) gift.category = input.category;
      if (input.isAnimated !== undefined) gift.isAnimated = input.isAnimated;
      if (input.svgaUrl !== undefined) gift.svgaUrl = input.svgaUrl;
      if (input.soundUrl !== undefined) gift.soundUrl = input.soundUrl;
      if (input.soundDuration !== undefined) gift.soundDuration = input.soundDuration;
      if (input.isActive !== undefined) gift.isActive = input.isActive;

      console.log("[Admin] Updated gift:", input.id);
      return gift;
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(({ input }) => {
      const existed = gifts.delete(input.id);
      if (!existed) throw new Error("Gift not found");
      console.log("[Admin] Deleted gift:", input.id);
      return { success: true };
    }),

  transactions: adminProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(100).default(20),
      })
    )
    .query(({ input }) => {
      const sorted = [...giftTransactions].sort((a, b) => b.timestamp - a.timestamp);
      const total = sorted.length;
      const start = (input.page - 1) * input.limit;
      const items = sorted.slice(start, start + input.limit);
      return { items, total, page: input.page, totalPages: Math.ceil(total / input.limit) };
    }),
});
