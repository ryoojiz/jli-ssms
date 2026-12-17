import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { MODUL_IMPOR } from "@/lib/modul-impor";
import { TRANSFORM_OPERATIONS } from "@/lib/data-transformation";

const RuleSchema = z.object({
  sheet: z.string().min(1).max(100),
  column: z.string().min(1).max(100),
  operation: z.enum(TRANSFORM_OPERATIONS),
  find: z.string().max(500).optional(),
  replacement: z.string().max(500).optional(),
  value: z.string().max(500).optional(),
});
const ChannelSchema = z.string().min(1).max(60);

function validateChannel(channel: string) {
  if (channel !== "sekolah" && !MODUL_IMPOR.some((module) => module.id === channel))
    throw new Error("Kanal impor tidak dikenal.");
}

export const ambilResepImpor = createServerFn({ method: "GET" })
  .validator((data) => z.object({ channel: ChannelSchema }).parse(data))
  .handler(async ({ data }) => {
    validateChannel(data.channel);
    const { requireIdentity } = await import("@/db/auth.server");
    const { mysqlPool } = await import("@/db/mysql.server");
    const { sesi } = await requireIdentity(["operator"]);
    const [rows] = await mysqlPool().execute(
      `SELECT id,name,rules_json AS rules,updated_at
       FROM import_transformation_recipes
       WHERE school_id=? AND channel_name=? ORDER BY name`,
      [sesi.schoolId!, data.channel],
    );
    return (
      rows as Array<{
        id: string;
        name: string;
        rules: string | unknown;
        updated_at: string;
      }>
    ).map((row) => ({
      id: row.id,
      name: row.name,
      rules:
        typeof row.rules === "string"
          ? RuleSchema.array().parse(JSON.parse(row.rules))
          : RuleSchema.array().parse(row.rules),
      updatedAt: row.updated_at,
    }));
  });

export const simpanResepImpor = createServerFn({ method: "POST" })
  .validator((data) =>
    z
      .object({
        channel: ChannelSchema,
        name: z.string().trim().min(1).max(100),
        rules: z.array(RuleSchema).min(1).max(100),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    validateChannel(data.channel);
    const { requireIdentity } = await import("@/db/auth.server");
    const { mysqlPool } = await import("@/db/mysql.server");
    const { randomUUID } = await import("node:crypto");
    const { sesi } = await requireIdentity(["operator"]);
    await mysqlPool().execute(
      `INSERT INTO import_transformation_recipes
         (school_id,id,channel_name,name,rules_json,created_by,created_at,updated_at)
       VALUES (?,?,?,?,?,?,NOW(3),NOW(3))
       ON DUPLICATE KEY UPDATE rules_json=VALUES(rules_json),created_by=VALUES(created_by),updated_at=NOW(3)`,
      [
        sesi.schoolId!,
        randomUUID(),
        data.channel,
        data.name,
        JSON.stringify(data.rules),
        sesi.email,
      ],
    );
    return { success: true };
  });
