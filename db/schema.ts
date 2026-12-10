import { integer, jsonb, pgTable, uuid } from "drizzle-orm/pg-core";

export const workspaces = pgTable("workspaces", {
  userId: uuid("user_id").primaryKey(),
  data: jsonb("data").notNull(),
  revision: integer("revision").notNull(),
});
