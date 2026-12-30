import { failureRun } from "./run-ledger";
import { NextResponse } from "next/server";
import { StrataError } from "@strata/contracts";

export function makeTraceId(): string {
  return `tr_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function jsonError(err: unknown) {
  const traceId = makeTraceId();
  const id = failureRun(err);
  const headers = { "Cache-Control": "private, no-store", ...(id ? { "X-Strata-Run": id } : {}) };
  if (err instanceof StrataError) {
    return NextResponse.json(
      {
        error: {
          code: err.code,
          message: err.message,
          traceId,
          details: err.details,
        },
      },
      { status: err.status, headers },
    );
  }
  console.error("[strata:api]", traceId, err instanceof Error ? err.message : "unknown_error");
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Internal server error.",
        traceId,
      },
    },
    { status: 500, headers },
  );
}
