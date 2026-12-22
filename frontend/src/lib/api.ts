import { useSyncExternalStore } from "react";

export type ApiErrorKind = "fields" | "missing" | "connection" | "server";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly fields: Record<string, string>;

  constructor(
    kind: ApiErrorKind,
    message: string,
    fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.fields = fields;
  }
}

export const CONNECTION_MESSAGE =
  "Can't reach Accountable. Check that it's still running.";

let connectionLost = false;
const listeners = new Set<() => void>();
const reconnectListeners = new Set<() => void>();

function setConnectionLost(lost: boolean) {
  if (lost === connectionLost) return;
  connectionLost = lost;
  listeners.forEach((listener) => listener());
  if (!lost) reconnectListeners.forEach((listener) => listener());
}

/** Runs each time the connection comes back, whichever reply showed it. */
export function onReconnect(listener: () => void) {
  reconnectListeners.add(listener);
  return () => {
    reconnectListeners.delete(listener);
  };
}

export function isConnectionLost() {
  return connectionLost;
}

export function useConnectionLost() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => connectionLost,
  );
}

type Options = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

async function readJson(reply: Response): Promise<unknown> {
  try {
    return await reply.json();
  } catch {
    return null;
  }
}

function recordValue(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function detailOf(data: unknown, fallback: string): string {
  const detail = recordValue(data)?.detail;
  return typeof detail === "string" ? detail : fallback;
}

function fieldsOf(data: unknown): Record<string, string> {
  const fields = recordValue(recordValue(data)?.fields);
  if (!fields) return {};
  return Object.fromEntries(
    Object.entries(fields).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

function errorForResponse(status: number, data: unknown): ApiError {
  if (status === 404)
    return new ApiError(
      "missing",
      detailOf(data, "That record no longer exists."),
    );
  if (status === 422)
    return new ApiError(
      "fields",
      detailOf(data, "Check the form."),
      fieldsOf(data),
    );
  return new ApiError("server", detailOf(data, "Something went wrong."));
}

export async function api<T>(
  path: string,
  { method = "GET", body, signal }: Options = {},
): Promise<T> {
  let reply: Response;
  try {
    reply = await fetch(`/api${path}`, {
      method,
      signal,
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    setConnectionLost(true);
    throw new ApiError("connection", CONNECTION_MESSAGE);
  }

  // The backend answers every error in JSON. A non-JSON 5xx comes from the dev
  // server, which is still up but can't reach the backend behind it.
  const isJson =
    reply.headers.get("content-type")?.includes("application/json") ?? false;
  if (reply.status >= 500 && !isJson) {
    setConnectionLost(true);
    throw new ApiError("connection", CONNECTION_MESSAGE);
  }
  setConnectionLost(false);

  if (!reply.ok) throw errorForResponse(reply.status, await readJson(reply));
  return (reply.status === 204 ? undefined : await reply.json()) as T;
}
