import * as z from "zod";

import { createTRPCRouter, adminProcedure } from "../create-context";
import { users } from "./auth";

interface AppConfig {
  appName: string;
  maintenanceMode: boolean;
  minAppVersion: string;
  maxStreamDuration: number;
  giftCommissionRate: number;
  minWithdrawalAmount: number;
  pmCostNonFriend: number;
  zegoAppId: string;
  zegoAppSign: string;
  zegoServerUrl: string;
  zegoEnabled: boolean;
  announcementText: string;
  announcementEnabled: boolean;
}

let appConfig: AppConfig = {
  appName: "LiveApp",
  maintenanceMode: false,
  minAppVersion: "1.0.0",
  maxStreamDuration: 240,
  giftCommissionRate: 0.6,
  minWithdrawalAmount: 100,
  pmCostNonFriend: 10,
  zegoAppId: "643050362",
  zegoAppSign: "a25349d6d7f587b0b823d5377ac5b7a3bbd0e19401a49c13e4b7a2c908e68743",
  zegoServerUrl: "wss://webliveroom643050362-api.coolzcloud.com/ws",
  zegoEnabled: true,
  announcementText: "",
  announcementEnabled: false,
};

interface AuditLog {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  target: string;
  details: string;
  timestamp: number;
}

const auditLogs: AuditLog[] = [];

function logAudit(adminId: string, action: string, target: string, details: string) {
  const admin = users.get(adminId);
  auditLogs.push({
    id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    adminId,
    adminName: admin?.name ?? "Unknown",
    action,
    target,
    details,
    timestamp: Date.now(),
  });
}

export const adminRouter = createTRPCRouter({
  dashboard: adminProcedure.query(() => {
    const allUsers = Array.from(users.values());
    const totalUsers = allUsers.length;
    const activeUsers = allUsers.filter((u) => u.lastLogin > Date.now() - 7 * 24 * 60 * 60 * 1000).length;
    const vipUsers = allUsers.filter((u) => u.isVip).length;
    const bannedUsers = allUsers.filter((u) => u.isBanned).length;
    const agencyUsers = allUsers.filter((u) => u.isAgency).length;
    const totalCoinsInCirculation = allUsers.reduce((s, u) => s + u.coins, 0);
    const totalDiamondsInCirculation = allUsers.reduce((s, u) => s + u.diamonds, 0);

    return {
      totalUsers,
      activeUsers,
      vipUsers,
      bannedUsers,
      agencyUsers,
      totalCoinsInCirculation,
      totalDiamondsInCirculation,
      config: appConfig,
    };
  }),

  getConfig: adminProcedure.query(() => {
    return appConfig;
  }),

  updateConfig: adminProcedure
    .input(
      z.object({
        appName: z.string().optional(),
        maintenanceMode: z.boolean().optional(),
        minAppVersion: z.string().optional(),
        maxStreamDuration: z.number().min(30).max(600).optional(),
        giftCommissionRate: z.number().min(0).max(1).optional(),
        minWithdrawalAmount: z.number().min(1).optional(),
        pmCostNonFriend: z.number().min(0).optional(),
        zegoAppId: z.string().optional(),
        zegoAppSign: z.string().optional(),
        zegoServerUrl: z.string().optional(),
        zegoEnabled: z.boolean().optional(),
        announcementText: z.string().optional(),
        announcementEnabled: z.boolean().optional(),
      })
    )
    .mutation(({ ctx, input }) => {
      const changes: string[] = [];
      for (const [key, value] of Object.entries(input)) {
        if (value !== undefined) {
          const oldValue = appConfig[key as keyof AppConfig];
          (appConfig as unknown as Record<string, unknown>)[key] = value;
          if (key.toLowerCase().includes("sign") || key.toLowerCase().includes("secret")) {
            changes.push(`${key}: ***`);
          } else {
            changes.push(`${key}: ${oldValue} -> ${value}`);
          }
        }
      }

      logAudit(ctx.userId, "update_config", "app_config", changes.join(", "));
      console.log("[Admin] Config updated:", changes.join(", "));
      return { success: true, config: appConfig };
    }),

  auditLog: adminProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(100).default(30),
      })
    )
    .query(({ input }) => {
      const sorted = [...auditLogs].sort((a, b) => b.timestamp - a.timestamp);
      const total = sorted.length;
      const start = (input.page - 1) * input.limit;
      const items = sorted.slice(start, start + input.limit);
      return { items, total, page: input.page, totalPages: Math.ceil(total / input.limit) };
    }),

  broadcastMessage: adminProcedure
    .input(
      z.object({
        title: z.string().min(1).max(100),
        message: z.string().min(1).max(500),
        targetGroup: z.enum(["all", "vip", "agency"]).default("all"),
      })
    )
    .mutation(({ ctx, input }) => {
      logAudit(ctx.userId, "broadcast_message", input.targetGroup, `${input.title}: ${input.message}`);
      console.log("[Admin] Broadcast sent to", input.targetGroup, ":", input.title);
      return { success: true, sentTo: input.targetGroup };
    }),

  getZegoConfig: adminProcedure.query(() => {
    return {
      appId: appConfig.zegoAppId,
      appSignConfigured: appConfig.zegoAppSign.length > 0,
      appSignPreview: appConfig.zegoAppSign
        ? `${appConfig.zegoAppSign.substring(0, 8)}${'••••••••'}${appConfig.zegoAppSign.substring(Math.max(0, appConfig.zegoAppSign.length - 8))}`
        : '',
      serverUrl: appConfig.zegoServerUrl,
      enabled: appConfig.zegoEnabled,
    };
  }),

  saveZegoConfig: adminProcedure
    .input(
      z.object({
        appId: z.string().min(1, 'App ID is required'),
        appSign: z.string().optional(),
        serverUrl: z.string().optional(),
        enabled: z.boolean(),
      })
    )
    .mutation(({ ctx, input }) => {
      appConfig.zegoAppId = input.appId;
      if (input.appSign && input.appSign.length > 0) {
        appConfig.zegoAppSign = input.appSign;
      }
      appConfig.zegoServerUrl = input.serverUrl ?? '';
      appConfig.zegoEnabled = input.enabled;

      logAudit(
        ctx.userId,
        'update_zego_config',
        'zegocloud',
        `AppID: ${input.appId}, Enabled: ${input.enabled}, AppSign: ${input.appSign ? '***updated***' : '***unchanged***'}`
      );
      console.log('[Admin] ZegoCloud config saved securely. AppID:', input.appId, 'Enabled:', input.enabled);

      return {
        success: true,
        appId: appConfig.zegoAppId,
        appSignConfigured: appConfig.zegoAppSign.length > 0,
        serverUrl: appConfig.zegoServerUrl,
        enabled: appConfig.zegoEnabled,
      };
    }),

  deleteZegoConfig: adminProcedure.mutation(({ ctx }) => {
    const oldAppId = appConfig.zegoAppId;
    appConfig.zegoAppId = '';
    appConfig.zegoAppSign = '';
    appConfig.zegoServerUrl = '';
    appConfig.zegoEnabled = false;

    logAudit(ctx.userId, 'delete_zego_config', 'zegocloud', `Cleared config (was AppID: ${oldAppId})`);
    console.log('[Admin] ZegoCloud config cleared');

    return { success: true };
  }),
});

export { logAudit, appConfig };
