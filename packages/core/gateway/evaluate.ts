import { TOOL_ARG_SCHEMAS, ToolName } from "../schema";
import type { Action, Condition, Policy } from "./policy";

export type Decision = {
  decision: Action;
  ruleId: string | null; // which rule decided, or a built-in id
  reason: string;
};

// When several rules match, the most severe action wins.
const SEVERITY: Record<Action, number> = {
  allow: 0,
  require_approval: 1,
  block: 2,
};

type Args = Record<string, unknown>;

/** Does one condition hold for these args? No eval(), just a fixed set of operators. */
function matches(cond: Condition, args: Args): boolean {
  const actual = args[cond.field];
  const expected = cond.value;

  switch (cond.op) {
    case "gt":
      return typeof actual === "number" && typeof expected === "number" && actual > expected;
    case "gte":
      return typeof actual === "number" && typeof expected === "number" && actual >= expected;
    case "lt":
      return typeof actual === "number" && typeof expected === "number" && actual < expected;
    case "lte":
      return typeof actual === "number" && typeof expected === "number" && actual <= expected;
    case "eq":
      return actual === expected;
    case "neq":
      return actual !== expected;
    case "ends_with":
      return (
        typeof actual === "string" &&
        typeof expected === "string" &&
        actual.toLowerCase().endsWith(expected.toLowerCase())
      );
    case "not_ends_with":
      // Fails closed: a missing or non-string value counts as a match.
      return !(
        typeof actual === "string" &&
        typeof expected === "string" &&
        actual.toLowerCase().endsWith(expected.toLowerCase())
      );
    case "in":
      return Array.isArray(expected) && typeof actual === "string" && expected.includes(actual);
    case "not_in":
      return !(Array.isArray(expected) && typeof actual === "string" && expected.includes(actual));
  }
}

/**
 * Decide what to do with one tool call. Pure: no I/O, no randomness.
 *
 * 1. Unknown tool        -> block
 * 2. Invalid arguments   -> block
 * 3. Matching rules      -> most severe action wins (block > require_approval > allow)
 * 4. No matching rule    -> policy.default_action
 */
export function evaluate(toolName: string, rawArgs: unknown, policy: Policy): Decision {
  const parsedName = ToolName.safeParse(toolName);
  if (!parsedName.success) {
    return { decision: "block", ruleId: "unknown-tool", reason: `Unknown tool: ${toolName}` };
  }
  const tool = parsedName.data;

  const parsedArgs = TOOL_ARG_SCHEMAS[tool].safeParse(rawArgs);
  if (!parsedArgs.success) {
    const issues = parsedArgs.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    return { decision: "block", ruleId: "arg-validation", reason: `Invalid arguments: ${issues}` };
  }
  const args = parsedArgs.data as Args;

  let winner: Decision | null = null;
  for (const rule of policy.rules) {
    if (rule.tool !== "*" && rule.tool !== tool) continue;
    if (rule.when && !matches(rule.when, args)) continue;

    if (winner === null || SEVERITY[rule.action] > SEVERITY[winner.decision]) {
      winner = {
        decision: rule.action,
        ruleId: rule.id,
        reason: rule.reason ?? `Matched rule ${rule.id}`,
      };
    }
  }

  return (
    winner ?? {
      decision: policy.default_action,
      ruleId: null,
      reason: "No rule matched; default action applied",
    }
  );
}