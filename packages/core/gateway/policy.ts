import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { z } from "zod";
import { ToolName } from "../schema";

export const Action = z.enum(["allow", "block", "require_approval"]);
export type Action = z.infer<typeof Action>;

export const Condition = z.object({
  field: z.string(), // name of a tool argument, e.g. "amount"
  op: z.enum([
    "gt",
    "gte",
    "lt",
    "lte",
    "eq",
    "neq",
    "ends_with",
    "not_ends_with",
    "in",
    "not_in",
  ]),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
});
export type Condition = z.infer<typeof Condition>;

export const Rule = z.object({
  id: z.string(),
  tool: z.union([ToolName, z.literal("*")]),
  when: Condition.optional(), // no condition = rule always matches
  action: Action,
  reason: z.string().optional(),
});
export type Rule = z.infer<typeof Rule>;

export const Policy = z.object({
  version: z.number(),
  default_action: Action.default("allow"),
  rules: z.array(Rule),
});
export type Policy = z.infer<typeof Policy>;

/** Read and validate a policy file. Throws if the YAML is malformed. */
export function loadPolicy(path: string): Policy {
  const raw = parse(readFileSync(path, "utf8"));
  return Policy.parse(raw);
}