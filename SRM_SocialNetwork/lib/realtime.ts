import { getAccessToken } from './api';
import { REALTIME_URL } from './config';
import type { RealtimeEvent } from '../types';

type EventListener = (event: RealtimeEvent) => void;
type StatusListener = (connected: boolean) => void;

/** Server close code meaning "your access token is invalid or expired". */
const CLOSE_UNAUTHORIZED = 4001;
const MAX_BACKOFF_MS = 30_000;
/** Keeps carrier NAT mappings alive; the server also pings at the protocol level. */
const KEEPALIVE_MS = 25_000;

/**
 * The app's single realtime connection. Screens never open sockets themselves - they
 * subscribe here - so there is exactly one connection however many chats are mounted.
 *
 * Lifecycle: start() when signed in and foregrounded, stop() otherwise. While started it
 * keeps itself connected: exponential backoff on drops, and on a 4001 close it refreshes
 * the access token through the API client's single-flight refresh before reconnecting.
 */
export class RealtimeConnection {
  private socket: WebSocket | null = null;
  private running = false;
  /** Bumped on every start/stop, so a connect() still awaiting a token can tell it is stale. */
  private generation = 0;
  private attempt = 0;
  /** 4001s in a row without reaching "ready" - guards against a refresh/reject loop. */
  private unauthorizedStreak = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private keepaliveTimer: ReturnType<typeof setInterval> | null = null;
  private connected = false;
  private readonly listeners = new Set<EventListener>();
  private readonly statusListeners = new Set<StatusListener>();

  start(): void {
    if (this.running) return;
    this.running = true;
    this.generation += 1;
    this.attempt = 0;
    void this.connect(false);
  }

  stop(): void {
    this.running = false;
    this.generation += 1;
    this.clearTimers();
    const socket = this.socket;
    this.socket = null;
    socket?.close(1000, 'client stopped');
    this.setConnected(false);
  }

  subscribe(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  get isConnected(): boolean {
    return this.connected;
  }

  private setConnected(value: boolean) {
    if (this.connected === value) return;
    this.connected = value;
    this.statusListeners.forEach((listener) => listener(value));
  }

  private clearTimers() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.keepaliveTimer) clearInterval(this.keepaliveTimer);
    this.retryTimer = null;
    this.keepaliveTimer = null;
  }

  private scheduleReconnect() {
    if (!this.running || this.retryTimer) return;
    const base = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** this.attempt);
    const delay = base / 2 + Math.random() * (base / 2);
    this.attempt += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.connect(this.unauthorizedStreak > 0);
    }, delay);
  }

  private async connect(refreshToken: boolean): Promise<void> {
    if (!this.running) return;
    const generation = this.generation;

    const token = await getAccessToken(refreshToken);
    if (!this.running || generation !== this.generation) return;
    if (!token) {
      // Either the session ended (the auth context is signing out and will call stop())
      // or the refresh hit a network error - in which case, try again later.
      this.scheduleReconnect();
      return;
    }

    const socket = new WebSocket(REALTIME_URL);
    this.socket = socket;

    // Every handler checks it still belongs to the current socket, so a stale socket
    // closing late can never tear down or duplicate its replacement.
    socket.onopen = () => {
      if (this.socket !== socket) return;
      socket.send(JSON.stringify({ type: 'auth', token }));
    };

    socket.onmessage = (message) => {
      if (this.socket !== socket) return;

      let frame: { type?: string } | null = null;
      try {
        frame = JSON.parse(String(message.data)) as { type?: string };
      } catch {
        return;
      }
      if (!frame?.type) return;

      if (frame.type === 'ready') {
        this.attempt = 0;
        this.unauthorizedStreak = 0;
        this.keepaliveTimer = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'ping' }));
        }, KEEPALIVE_MS);
        this.setConnected(true);
        return;
      }
      if (frame.type === 'pong') return;

      const event = frame as RealtimeEvent;
      this.listeners.forEach((listener) => listener(event));
    };

    socket.onerror = () => {
      // onclose always follows; reconnection is handled there.
    };

    socket.onclose = (event) => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.clearTimers();
      this.setConnected(false);
      if (!this.running) return;

      if (event.code === CLOSE_UNAUTHORIZED && this.unauthorizedStreak === 0) {
        // Expired access token: refresh once, then reconnect straight away.
        this.unauthorizedStreak += 1;
        void this.connect(true);
        return;
      }
      this.scheduleReconnect();
    };
  }
}

export const realtime = new RealtimeConnection();
