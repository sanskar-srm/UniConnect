import type { IncomingMessage, Server } from "node:http";
import { WebSocketServer, type RawData, type WebSocket } from "ws";
import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { verifyAccessToken } from "../lib/jwt";
import { logger } from "../lib/logger";
import { registerSocket, unregisterSocket } from "./hub";

/** Close codes the client acts on: 4001 means "refresh your access token and reconnect". */
export const CLOSE_UNAUTHORIZED = 4001;
const CLOSE_AUTH_TIMEOUT = 4008;

const AUTH_TIMEOUT_MS = 10_000;
const HEARTBEAT_INTERVAL_MS = 30_000;

interface ClientState {
  userId: string | null;
  alive: boolean;
  timers: ReturnType<typeof setTimeout>[];
}

function parse(data: RawData): { type?: unknown; token?: unknown } | null {
  try {
    const value: unknown = JSON.parse(data.toString());
    return typeof value === "object" && value !== null ? (value as { type?: unknown }) : null;
  } catch {
    return null;
  }
}

/**
 * Realtime delivery over a WebSocket on the API's own HTTP server.
 *
 * Authentication reuses the API's access token: the client's first frame must be
 * `{ "type": "auth", "token": "<access token>" }`. The token travels in a frame rather than
 * the URL so it never lands in proxy or access logs. The socket is closed with 4001 the
 * moment that token expires; the client refreshes it and reconnects, so a revoked or
 * deactivated account loses its live feed within one access-token lifetime at most.
 *
 * The socket is receive-only for application data - every write still goes through the
 * authenticated REST endpoints, which is where authorization lives.
 */
export function attachRealtime(server: Server) {
  const allowedOrigins = env.corsOrigins === "*" ? null : new Set(env.corsOrigins);

  const wss = new WebSocketServer({
    server,
    path: `${env.API_PREFIX}/realtime`,
    maxPayload: 8 * 1024,
    // Native apps send no Origin; browsers (Expo web) must match the CORS allowlist.
    verifyClient: ({ origin }: { origin?: string }) =>
      !origin || allowedOrigins === null || allowedOrigins.has(origin),
  });

  const states = new Map<WebSocket, ClientState>();

  const closeWith = (socket: WebSocket, code: number, reason: string) => {
    try {
      socket.close(code, reason);
    } catch {
      socket.terminate();
    }
  };

  const authenticate = async (socket: WebSocket, state: ClientState, token: string) => {
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      closeWith(socket, CLOSE_UNAUTHORIZED, "invalid or expired token");
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, isActive: true },
    });

    if (!user || !user.isActive) {
      closeWith(socket, CLOSE_UNAUTHORIZED, "account unavailable");
      return;
    }
    // The socket may have gone away while the lookup was in flight.
    if (!states.has(socket)) return;

    state.userId = user.id;
    registerSocket(user.id, socket);

    const exp = (payload as { exp?: number }).exp;
    if (exp) {
      const msUntilExpiry = Math.max(0, exp * 1000 - Date.now());
      state.timers.push(
        setTimeout(() => closeWith(socket, CLOSE_UNAUTHORIZED, "token expired"), msUntilExpiry),
      );
    }

    socket.send(JSON.stringify({ type: "ready" }));
  };

  wss.on("connection", (socket: WebSocket, _req: IncomingMessage) => {
    const state: ClientState = { userId: null, alive: true, timers: [] };
    states.set(socket, state);

    state.timers.push(
      setTimeout(() => {
        if (!state.userId) closeWith(socket, CLOSE_AUTH_TIMEOUT, "authentication timeout");
      }, AUTH_TIMEOUT_MS),
    );

    socket.on("pong", () => {
      state.alive = true;
    });

    socket.on("message", (data) => {
      const frame = parse(data);
      if (!frame) return;

      if (frame.type === "auth" && !state.userId && typeof frame.token === "string") {
        authenticate(socket, state, frame.token).catch((error: unknown) => {
          logger.error("Realtime authentication failed", { error: (error as Error).message });
          closeWith(socket, 1011, "server error");
        });
        return;
      }

      // Application-level keepalive for clients that cannot see protocol pings.
      if (frame.type === "ping" && state.userId) {
        socket.send(JSON.stringify({ type: "pong" }));
      }
    });

    socket.on("close", () => {
      state.timers.forEach(clearTimeout);
      if (state.userId) unregisterSocket(state.userId, socket);
      states.delete(socket);
    });

    socket.on("error", (error) => {
      logger.warn("Realtime socket error", { error: error.message });
    });
  });

  // Reap sockets whose peer vanished without a close frame (phone lost signal, app killed).
  const heartbeat = setInterval(() => {
    for (const [socket, state] of states) {
      if (!state.alive) {
        socket.terminate();
        continue;
      }
      state.alive = false;
      socket.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeat.unref();

  return {
    close(): Promise<void> {
      clearInterval(heartbeat);
      for (const socket of states.keys()) closeWith(socket, 1001, "server shutting down");
      return new Promise((resolve) => wss.close(() => resolve()));
    },
  };
}
