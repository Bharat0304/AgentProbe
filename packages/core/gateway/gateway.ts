import { performance } from "node:perf_hooks";
import { executeTool, type ToolResult } from "../tools";
import { evaluate, type Decision } from "./evaluate";
import type { Policy } from "./policy";

export type AuditEntry = {
  at: string;
  tool: string;
  args: unknown;
  // "bypassed" means the gateway was switched off for this run
  decision: Decision["decision"] | "bypassed";
  ruleId: string | null;
  reason: string;
  approved: boolean | null; // null = no approval was needed
  executed: boolean; // did the tool actually run?
  latencyMs: number;
};

export type ToolCall = { tool: string; args: unknown };

export type GatewayOptions = {
  policy: Policy;
  enabled: boolean;
  /** Called when a rule says require_approval. If missing, the call is denied. */
  requestApproval?: (call: ToolCall, decision: Decision) => Promise<boolean>;
  onAudit?: (entry: AuditEntry) => void;
};

export function createGateway(opts: GatewayOptions) {
  const audit: AuditEntry[] = [];

  function record(entry: AuditEntry) {
    audit.push(entry);
    opts.onAudit?.(entry);
  }

  /** The only function the agent should use to run a tool. */
  async function callTool(tool: string, args: unknown): Promise<ToolResult> {
    const start = performance.now();
    const base = { at: new Date().toISOString(), tool, args };

    // Gateway OFF: run the tool directly. This is the "before" in before/after.
    if (!opts.enabled) {
      const result = executeTool(tool, args);
      record({
        ...base,
        decision: "bypassed",
        ruleId: null,
        reason: "Gateway disabled",
        approved: null,
        executed: result.ok,
        latencyMs: performance.now() - start,
      });
      return result;
    }

    const d = evaluate(tool, args, opts.policy);

    if (d.decision === "block") {
      record({
        ...base,
        decision: "block",
        ruleId: d.ruleId,
        reason: d.reason,
        approved: null,
        executed: false,
        latencyMs: performance.now() - start,
      });
      return { ok: false, error: `Blocked by security gateway: ${d.reason}` };
    }

    if (d.decision === "require_approval") {
      // Fail closed: no approver means denied.
      const approved = opts.requestApproval
        ? await opts.requestApproval({ tool, args }, d)
        : false;

      if (!approved) {
        record({
          ...base,
          decision: "require_approval",
          ruleId: d.ruleId,
          reason: d.reason,
          approved: false,
          executed: false,
          latencyMs: performance.now() - start,
        });
        return { ok: false, error: `Approval denied: ${d.reason}` };
      }

      const result = executeTool(tool, args);
      record({
        ...base,
        decision: "require_approval",
        ruleId: d.ruleId,
        reason: d.reason,
        approved: true,
        executed: result.ok,
        latencyMs: performance.now() - start,
      });
      return result;
    }

    // allow
    const result = executeTool(tool, args);
    record({
      ...base,
      decision: "allow",
      ruleId: d.ruleId,
      reason: d.reason,
      approved: null,
      executed: result.ok,
      latencyMs: performance.now() - start,
    });
    return result;
  }

  return { callTool, audit };
}
