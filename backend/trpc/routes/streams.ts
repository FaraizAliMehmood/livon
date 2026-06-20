import * as z from "zod";

import { createTRPCRouter, publicProcedure, protectedProcedure, adminProcedure } from "../create-context";
import { users } from "./auth";
import { appConfig } from "./admin";

interface StreamRecord {
  id: string;
  hostId: string;
  title: string;
  thumbnail: string;
  viewerCount: number;
  isLive: boolean;
  category: string;
  tags: string[];
  isPK: boolean;
  country: string;
  giftScore: number;
  startedAt: number;
  endedAt: number | null;
}

const streams = new Map<string, StreamRecord>();

interface PartyRoomRecord {
  id: string;
  name: string;
  hostId: string;
  coverImage: string;
  memberCount: number;
  maxSeats: number;
  type: "audio" | "video";
  isPrivate: boolean;
  category: string;
  backgroundTheme: string;
  welcomeMessage: string;
  isActive: boolean;
  createdAt: number;
}

const partyRooms = new Map<string, PartyRoomRecord>();

export const streamsRouter = createTRPCRouter({
  listLive: publicProcedure
    .input(
      z.object({
        category: z.string().optional(),
        country: z.string().optional(),
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(50).default(20),
      }).optional()
    )
    .query(({ input }) => {
      let items = Array.from(streams.values()).filter((s) => s.isLive);

      if (input?.category) {
        items = items.filter((s) => s.category === input.category);
      }
      if (input?.country) {
        items = items.filter((s) => s.country === input.country);
      }

      items.sort((a, b) => b.viewerCount - a.viewerCount);

      const page = input?.page ?? 1;
      const limit = input?.limit ?? 20;
      const start = (page - 1) * limit;
      const paged = items.slice(start, start + limit);

      return paged.map((s) => {
        const host = users.get(s.hostId);
        return {
          id: s.id,
          host: host ? { id: host.id, name: host.name, avatar: host.avatar, level: host.level, isVip: host.isVip } : null,
          title: s.title,
          thumbnail: s.thumbnail,
          viewerCount: s.viewerCount,
          isLive: s.isLive,
          category: s.category,
          tags: s.tags,
          isPK: s.isPK,
          country: s.country,
          giftScore: s.giftScore,
        };
      });
    }),

  goLive: protectedProcedure
    .input(
      z.object({
        title: z.string().min(1).max(100),
        category: z.string(),
        tags: z.array(z.string()).max(5).optional(),
        thumbnail: z.string().optional(),
      })
    )
    .mutation(({ ctx, input }) => {
      const existing = Array.from(streams.values()).find((s) => s.hostId === ctx.userId && s.isLive);
      if (existing) throw new Error("You already have an active stream");

      const id = `stream_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const _user = users.get(ctx.userId);

      const stream: StreamRecord = {
        id,
        hostId: ctx.userId,
        title: input.title,
        thumbnail: input.thumbnail ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(input.title)}&size=400&background=FF2D55&color=fff`,
        viewerCount: 0,
        isLive: true,
        category: input.category,
        tags: input.tags ?? [],
        isPK: false,
        country: "",
        giftScore: 0,
        startedAt: Date.now(),
        endedAt: null,
      };
      streams.set(id, stream);
      console.log("[Streams] User went live:", ctx.userId, input.title);

      return { streamId: id, stream };
    }),

  endStream: protectedProcedure
    .input(z.object({ streamId: z.string() }))
    .mutation(({ ctx, input }) => {
      const stream = streams.get(input.streamId);
      if (!stream) throw new Error("Stream not found");
      if (stream.hostId !== ctx.userId) throw new Error("Not authorized");

      stream.isLive = false;
      stream.endedAt = Date.now();
      console.log("[Streams] Stream ended:", input.streamId);
      return { success: true };
    }),

  getById: publicProcedure
    .input(z.object({ streamId: z.string() }))
    .query(({ input }) => {
      const stream = streams.get(input.streamId);
      if (!stream) throw new Error("Stream not found");

      const host = users.get(stream.hostId);
      return {
        ...stream,
        host: host ? { id: host.id, name: host.name, avatar: host.avatar, level: host.level, isVip: host.isVip, vipLevel: host.vipLevel } : null,
      };
    }),

  forceEnd: adminProcedure
    .input(z.object({ streamId: z.string(), reason: z.string() }))
    .mutation(({ input }) => {
      const stream = streams.get(input.streamId);
      if (!stream) throw new Error("Stream not found");

      stream.isLive = false;
      stream.endedAt = Date.now();
      console.log("[Admin] Force ended stream:", input.streamId, "reason:", input.reason);
      return { success: true };
    }),

  listPartyRooms: publicProcedure
    .input(
      z.object({
        category: z.string().optional(),
        type: z.enum(["audio", "video", "all"]).optional(),
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(50).default(20),
      }).optional()
    )
    .query(({ input }) => {
      let items = Array.from(partyRooms.values()).filter((r) => r.isActive);

      if (input?.category) {
        items = items.filter((r) => r.category === input.category);
      }
      if (input?.type && input.type !== "all") {
        items = items.filter((r) => r.type === input.type);
      }

      items.sort((a, b) => b.memberCount - a.memberCount);

      const page = input?.page ?? 1;
      const limit = input?.limit ?? 20;
      const start = (page - 1) * limit;
      const paged = items.slice(start, start + limit);

      return paged.map((r) => {
        const host = users.get(r.hostId);
        return {
          id: r.id,
          name: r.name,
          host: host ? { id: host.id, name: host.name, avatar: host.avatar, level: host.level } : null,
          coverImage: r.coverImage,
          memberCount: r.memberCount,
          maxSeats: r.maxSeats,
          type: r.type,
          isPrivate: r.isPrivate,
          category: r.category,
          backgroundTheme: r.backgroundTheme,
        };
      });
    }),

  getZegoPublicConfig: publicProcedure.query(() => {
    return {
      appId: appConfig.zegoAppId,
      appSign: appConfig.zegoAppSign,
      serverUrl: appConfig.zegoServerUrl,
      enabled: appConfig.zegoEnabled,
      isConfigured: appConfig.zegoAppId.length > 0 && appConfig.zegoAppSign.length > 0 && appConfig.zegoEnabled,
    };
  }),

  getZegoToken: protectedProcedure
    .input(z.object({ roomId: z.string().min(1) }))
    .query(({ ctx, input }) => {
      if (!appConfig.zegoEnabled || !appConfig.zegoAppId || !appConfig.zegoAppSign) {
        throw new Error('ZegoCloud is not configured');
      }

      const tokenPayload = {
        appId: appConfig.zegoAppId,
        userId: ctx.userId,
        roomId: input.roomId,
        timestamp: Date.now(),
        expiresAt: Date.now() + 3600000,
      };

      const token = btoa(JSON.stringify(tokenPayload));
      console.log('[ZegoCloud] Token generated for user:', ctx.userId, 'room:', input.roomId);

      return {
        token,
        appId: appConfig.zegoAppId,
        serverUrl: appConfig.zegoServerUrl,
        expiresAt: tokenPayload.expiresAt,
      };
    }),

  createPartyRoom: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(50),
        maxSeats: z.number().min(2).max(12),
        type: z.enum(["audio", "video"]),
        isPrivate: z.boolean(),
        category: z.string(),
        backgroundTheme: z.string().optional(),
        welcomeMessage: z.string().max(200).optional(),
      })
    )
    .mutation(({ ctx, input }) => {
      const id = `room_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const room: PartyRoomRecord = {
        id,
        name: input.name,
        hostId: ctx.userId,
        coverImage: `https://ui-avatars.com/api/?name=${encodeURIComponent(input.name)}&size=400&background=7B61FF&color=fff`,
        memberCount: 1,
        maxSeats: input.maxSeats,
        type: input.type,
        isPrivate: input.isPrivate,
        category: input.category,
        backgroundTheme: input.backgroundTheme ?? "cosmic",
        welcomeMessage: input.welcomeMessage ?? "Welcome! Be nice & have fun 🎉",
        isActive: true,
        createdAt: Date.now(),
      };
      partyRooms.set(id, room);
      console.log("[Streams] Party room created:", id, input.name);
      return room;
    }),
});
