import * as z from "zod";

import { createTRPCRouter, publicProcedure } from "../create-context";
import { users } from "./auth";

export const rankingsRouter = createTRPCRouter({
  top: publicProcedure
    .input(
      z.object({
        type: z.enum(["wealth", "charm", "level", "followers"]).default("wealth"),
        period: z.enum(["daily", "weekly", "monthly", "all"]).default("weekly"),
        limit: z.number().min(1).max(100).default(50),
      })
    )
    .query(({ input }) => {
      const allUsers = Array.from(users.values()).filter((u) => !u.isBanned);

      let sorted: typeof allUsers;
      switch (input.type) {
        case "wealth":
          sorted = allUsers.sort((a, b) => (b.coins + b.diamonds * 10) - (a.coins + a.diamonds * 10));
          break;
        case "charm":
          sorted = allUsers.sort((a, b) => b.diamonds - a.diamonds);
          break;
        case "level":
          sorted = allUsers.sort((a, b) => b.level - a.level);
          break;
        case "followers":
          sorted = allUsers.sort((a, b) => b.followers - a.followers);
          break;
        default:
          sorted = allUsers;
      }

      return sorted.slice(0, input.limit).map((u, i) => ({
        rank: i + 1,
        user: {
          id: u.id,
          name: u.name,
          avatar: u.avatar,
          level: u.level,
          isVip: u.isVip,
          vipLevel: u.vipLevel,
        },
        score: input.type === "wealth"
          ? u.coins + u.diamonds * 10
          : input.type === "charm"
            ? u.diamonds
            : input.type === "level"
              ? u.level
              : u.followers,
        change: (["up", "down", "same"] as const)[Math.floor(Math.random() * 3)],
      }));
    }),
});
