import * as z from "zod";

import { createTRPCRouter, protectedProcedure, adminProcedure } from "../create-context";
import { users } from "./auth";

interface TransactionRecord {
  id: string;
  userId: string;
  type: "topup" | "gift_sent" | "gift_received" | "vip_purchase" | "withdrawal" | "admin_credit" | "admin_debit" | "diamond_exchange";
  amount: number;
  description: string;
  status: "completed" | "pending" | "failed";
  timestamp: number;
  metadata: Record<string, string>;
}

const transactions: TransactionRecord[] = [];

interface WithdrawalRequest {
  id: string;
  userId: string;
  amount: number;
  method: string;
  accountInfo: string;
  status: "pending" | "approved" | "rejected";
  createdAt: number;
  processedAt: number | null;
  processedBy: string | null;
  rejectionReason: string | null;
}

const withdrawalRequests: WithdrawalRequest[] = [];

function addTransaction(tx: Omit<TransactionRecord, "id" | "timestamp">) {
  const record: TransactionRecord = {
    ...tx,
    id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };
  transactions.push(record);
  return record;
}

export const walletRouter = createTRPCRouter({
  balance: protectedProcedure.query(({ ctx }) => {
    const user = users.get(ctx.userId);
    if (!user) throw new Error("User not found");
    return { coins: user.coins, diamonds: user.diamonds };
  }),

  history: protectedProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(50).default(20),
        type: z.string().optional(),
      })
    )
    .query(({ ctx, input }) => {
      let userTxs = transactions.filter((t) => t.userId === ctx.userId);
      if (input.type) {
        userTxs = userTxs.filter((t) => t.type === input.type);
      }
      userTxs.sort((a, b) => b.timestamp - a.timestamp);

      const total = userTxs.length;
      const start = (input.page - 1) * input.limit;
      const items = userTxs.slice(start, start + input.limit);

      return { items, total, page: input.page, totalPages: Math.ceil(total / input.limit) };
    }),

  topUp: protectedProcedure
    .input(
      z.object({
        packageId: z.string(),
        coins: z.number().min(1),
        price: z.number().min(0),
        bonus: z.number().min(0),
      })
    )
    .mutation(({ ctx, input }) => {
      const user = users.get(ctx.userId);
      if (!user) throw new Error("User not found");

      const totalCoins = input.coins + input.bonus;
      user.coins += totalCoins;

      const tx = addTransaction({
        userId: ctx.userId,
        type: "topup",
        amount: totalCoins,
        description: `Top Up - $${input.price} Package (+${input.bonus} bonus)`,
        status: "completed",
        metadata: { packageId: input.packageId, price: input.price.toString() },
      });

      console.log("[Wallet] Top up:", ctx.userId, totalCoins, "coins");
      return { success: true, newBalance: user.coins, transaction: tx };
    }),

  exchangeDiamonds: protectedProcedure
    .input(z.object({ diamonds: z.number().min(1) }))
    .mutation(({ ctx, input }) => {
      const user = users.get(ctx.userId);
      if (!user) throw new Error("User not found");
      if (user.diamonds < input.diamonds) throw new Error("Insufficient diamonds");

      const coinsReceived = Math.floor(input.diamonds * 10);
      user.diamonds -= input.diamonds;
      user.coins += coinsReceived;

      addTransaction({
        userId: ctx.userId,
        type: "diamond_exchange",
        amount: coinsReceived,
        description: `Exchanged ${input.diamonds} diamonds for ${coinsReceived} coins`,
        status: "completed",
        metadata: { diamondsSpent: input.diamonds.toString() },
      });

      console.log("[Wallet] Diamond exchange:", ctx.userId, input.diamonds, "->", coinsReceived);
      return { success: true, coins: user.coins, diamonds: user.diamonds };
    }),

  requestWithdrawal: protectedProcedure
    .input(
      z.object({
        amount: z.number().min(100),
        method: z.string().min(1),
        accountInfo: z.string().min(1),
      })
    )
    .mutation(({ ctx, input }) => {
      const user = users.get(ctx.userId);
      if (!user) throw new Error("User not found");
      if (user.diamonds < input.amount) throw new Error("Insufficient diamonds for withdrawal");

      user.diamonds -= input.amount;

      const request: WithdrawalRequest = {
        id: `wd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        userId: ctx.userId,
        amount: input.amount,
        method: input.method,
        accountInfo: input.accountInfo,
        status: "pending",
        createdAt: Date.now(),
        processedAt: null,
        processedBy: null,
        rejectionReason: null,
      };
      withdrawalRequests.push(request);

      addTransaction({
        userId: ctx.userId,
        type: "withdrawal",
        amount: -input.amount,
        description: `Withdrawal request - ${input.amount} diamonds via ${input.method}`,
        status: "pending",
        metadata: { withdrawalId: request.id, method: input.method },
      });

      console.log("[Wallet] Withdrawal request:", ctx.userId, input.amount, input.method);
      return { success: true, requestId: request.id };
    }),

  listWithdrawals: adminProcedure
    .input(
      z.object({
        status: z.enum(["pending", "approved", "rejected", "all"]).default("all"),
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(50).default(20),
      })
    )
    .query(({ input }) => {
      let items = [...withdrawalRequests];
      if (input.status !== "all") {
        items = items.filter((w) => w.status === input.status);
      }
      items.sort((a, b) => b.createdAt - a.createdAt);

      const total = items.length;
      const start = (input.page - 1) * input.limit;
      const paged = items.slice(start, start + input.limit);

      return {
        items: paged.map((w) => {
          const user = users.get(w.userId);
          return {
            ...w,
            userName: user?.name ?? "Unknown",
            userAvatar: user?.avatar ?? "",
          };
        }),
        total,
        page: input.page,
        totalPages: Math.ceil(total / input.limit),
      };
    }),

  processWithdrawal: adminProcedure
    .input(
      z.object({
        requestId: z.string(),
        action: z.enum(["approve", "reject"]),
        reason: z.string().optional(),
      })
    )
    .mutation(({ ctx, input }) => {
      const request = withdrawalRequests.find((w) => w.id === input.requestId);
      if (!request) throw new Error("Withdrawal request not found");
      if (request.status !== "pending") throw new Error("Request already processed");

      if (input.action === "approve") {
        request.status = "approved";
        request.processedAt = Date.now();
        request.processedBy = ctx.userId;
      } else {
        request.status = "rejected";
        request.processedAt = Date.now();
        request.processedBy = ctx.userId;
        request.rejectionReason = input.reason ?? "Request denied";

        const user = users.get(request.userId);
        if (user) {
          user.diamonds += request.amount;
        }
      }

      console.log("[Admin] Withdrawal", input.action, ":", input.requestId);
      return { success: true };
    }),

  adminStats: adminProcedure.query(() => {
    const totalTransactions = transactions.length;
    const totalTopUps = transactions.filter((t) => t.type === "topup").reduce((s, t) => s + t.amount, 0);
    const totalGiftsSent = transactions.filter((t) => t.type === "gift_sent").length;
    const pendingWithdrawals = withdrawalRequests.filter((w) => w.status === "pending").length;
    const totalWithdrawalsApproved = withdrawalRequests.filter((w) => w.status === "approved").reduce((s, w) => s + w.amount, 0);

    return {
      totalTransactions,
      totalTopUps,
      totalGiftsSent,
      pendingWithdrawals,
      totalWithdrawalsApproved,
    };
  }),
});

export { addTransaction };
