import * as z from "zod";

import { createTRPCRouter, protectedProcedure } from "../create-context";
import { users } from "./auth";

interface MessageRecord {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  type: "text" | "gift" | "image" | "system" | "broadcast";
  giftIcon: string;
  giftName: string;
  isRead: boolean;
  timestamp: number;
}

const messages: MessageRecord[] = [];
const friendships = new Map<string, Set<string>>();
const friendRequests: { id: string; fromId: string; toId: string; status: "pending" | "accepted" | "rejected"; timestamp: number }[] = [];

function areFriends(userA: string, userB: string): boolean {
  return friendships.get(userA)?.has(userB) ?? false;
}

function addFriendship(userA: string, userB: string) {
  if (!friendships.has(userA)) friendships.set(userA, new Set());
  if (!friendships.has(userB)) friendships.set(userB, new Set());
  friendships.get(userA)!.add(userB);
  friendships.get(userB)!.add(userA);
}

export const messagesRouter = createTRPCRouter({
  conversations: protectedProcedure.query(({ ctx }) => {
    const userMessages = messages.filter(
      (m) => m.senderId === ctx.userId || m.receiverId === ctx.userId
    );

    const conversationMap = new Map<string, MessageRecord>();
    for (const msg of userMessages) {
      const otherId = msg.senderId === ctx.userId ? msg.receiverId : msg.senderId;
      const existing = conversationMap.get(otherId);
      if (!existing || msg.timestamp > existing.timestamp) {
        conversationMap.set(otherId, msg);
      }
    }

    const conversations = Array.from(conversationMap.entries()).map(([otherId, lastMsg]) => {
      const otherUser = users.get(otherId);
      const unread = messages.filter(
        (m) => m.senderId === otherId && m.receiverId === ctx.userId && !m.isRead
      ).length;

      return {
        userId: otherId,
        userName: otherUser?.name ?? "Unknown",
        userAvatar: otherUser?.avatar ?? "",
        userLevel: otherUser?.level ?? 0,
        isOnline: Math.random() > 0.5,
        isFriend: areFriends(ctx.userId, otherId),
        lastMessage: lastMsg.text,
        lastMessageTime: lastMsg.timestamp,
        unreadCount: unread,
      };
    });

    conversations.sort((a, b) => b.lastMessageTime - a.lastMessageTime);
    return conversations;
  }),

  getMessages: protectedProcedure
    .input(
      z.object({
        userId: z.string(),
        limit: z.number().min(1).max(100).default(50),
        before: z.number().optional(),
      })
    )
    .query(({ ctx, input }) => {
      let convMessages = messages.filter(
        (m) =>
          (m.senderId === ctx.userId && m.receiverId === input.userId) ||
          (m.senderId === input.userId && m.receiverId === ctx.userId)
      );

      if (input.before) {
        convMessages = convMessages.filter((m) => m.timestamp < input.before!);
      }

      convMessages.sort((a, b) => b.timestamp - a.timestamp);
      const items = convMessages.slice(0, input.limit);

      items.forEach((m) => {
        if (m.receiverId === ctx.userId && !m.isRead) {
          m.isRead = true;
        }
      });

      return items.reverse();
    }),

  send: protectedProcedure
    .input(
      z.object({
        receiverId: z.string(),
        text: z.string().min(1).max(1000),
        type: z.enum(["text", "image"]).default("text"),
      })
    )
    .mutation(({ ctx, input }) => {
      const sender = users.get(ctx.userId);
      if (!sender) throw new Error("Sender not found");

      const receiver = users.get(input.receiverId);
      if (!receiver) throw new Error("Receiver not found");

      if (!areFriends(ctx.userId, input.receiverId)) {
        if (sender.coins < 10) {
          throw new Error("Insufficient coins to message non-friend (costs 10 coins)");
        }
        sender.coins -= 10;
      }

      const msg: MessageRecord = {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        senderId: ctx.userId,
        receiverId: input.receiverId,
        text: input.text,
        type: input.type,
        giftIcon: "",
        giftName: "",
        isRead: false,
        timestamp: Date.now(),
      };
      messages.push(msg);

      console.log("[Messages] Sent:", ctx.userId, "->", input.receiverId);
      return { success: true, message: msg };
    }),

  sendFriendRequest: protectedProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(({ ctx, input }) => {
      if (areFriends(ctx.userId, input.userId)) {
        throw new Error("Already friends");
      }

      const existing = friendRequests.find(
        (r) => r.fromId === ctx.userId && r.toId === input.userId && r.status === "pending"
      );
      if (existing) throw new Error("Friend request already sent");

      friendRequests.push({
        id: `fr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        fromId: ctx.userId,
        toId: input.userId,
        status: "pending",
        timestamp: Date.now(),
      });

      console.log("[Messages] Friend request:", ctx.userId, "->", input.userId);
      return { success: true };
    }),

  respondFriendRequest: protectedProcedure
    .input(
      z.object({
        requestId: z.string(),
        action: z.enum(["accept", "reject"]),
      })
    )
    .mutation(({ ctx, input }) => {
      const request = friendRequests.find((r) => r.id === input.requestId && r.toId === ctx.userId);
      if (!request) throw new Error("Friend request not found");
      if (request.status !== "pending") throw new Error("Request already processed");

      if (input.action === "accept") {
        request.status = "accepted";
        addFriendship(request.fromId, request.toId);

        const fromUser = users.get(request.fromId);
        const toUser = users.get(request.toId);
        if (fromUser) fromUser.friends += 1;
        if (toUser) toUser.friends += 1;
      } else {
        request.status = "rejected";
      }

      console.log("[Messages] Friend request", input.action, ":", input.requestId);
      return { success: true };
    }),

  friendRequests: protectedProcedure.query(({ ctx }) => {
    return friendRequests
      .filter((r) => r.toId === ctx.userId && r.status === "pending")
      .map((r) => {
        const fromUser = users.get(r.fromId);
        return {
          id: r.id,
          user: fromUser
            ? { id: fromUser.id, name: fromUser.name, avatar: fromUser.avatar, level: fromUser.level }
            : null,
          timestamp: r.timestamp,
        };
      });
  }),

  friends: protectedProcedure.query(({ ctx }) => {
    const friendIds = friendships.get(ctx.userId) ?? new Set();
    return Array.from(friendIds).map((fId) => {
      const friend = users.get(fId);
      return friend
        ? { id: friend.id, name: friend.name, avatar: friend.avatar, level: friend.level, isVip: friend.isVip, isOnline: Math.random() > 0.5 }
        : null;
    }).filter(Boolean);
  }),
});
