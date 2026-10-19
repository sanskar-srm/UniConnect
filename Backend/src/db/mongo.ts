import { MongoClient, type Collection, type Db, type Document } from "mongodb";
import { env } from "../config/env";
import { logger } from "../lib/logger";

/**
 * The two MongoDB sources behind UniLearn's library, and the only place in the API that talks
 * to either of them:
 *
 * 1. **Exclutch** (`EXCLUTCH_MONGODB_URI`) - a pre-existing database that belongs to another
 *    project. **Read-only, by instruction.** Nothing here may insert, update or delete in it,
 *    and no caller may reach past `libraryCollection()` to a handle that could.
 * 2. **This project's own cluster** (`LIBRARY_MONGODB_URI`) - where members' uploads are
 *    written. Separate cluster, separate credentials: an upload can never land in Exclutch.
 *
 * Both connections are opened lazily, on the first request that needs them, so a missing or
 * unreachable Mongo never blocks API startup or the Postgres-backed rest of the app.
 */

interface Source {
  label: string;
  uri: () => string;
  database: () => string;
  client: MongoClient | null;
  connecting: Promise<MongoClient> | null;
  /** While a cluster is down: when to bother dialling it again, and what it said last time. */
  downUntil: number;
  lastError: Error | null;
  /** Exclutch reads are happy on a secondary; our own writes must not be. */
  readonly readOnly: boolean;
}

/**
 * How long a cluster that just refused us is left alone. Dialling it costs the full 8-second
 * server-selection timeout, so without this every library request on a paused or unreachable
 * cluster hangs for 8 seconds before failing - once per request, for as long as it is down.
 * Inside the window the stored error is re-thrown at once instead.
 */
const RETRY_AFTER_MS = 30_000;

const sources = {
  exclutch: {
    label: "Exclutch (read-only)",
    uri: () => env.EXCLUTCH_MONGODB_URI,
    database: () => env.EXCLUTCH_MONGODB_DB,
    client: null,
    connecting: null,
    downUntil: 0,
    lastError: null,
    readOnly: true,
  } as Source,
  uploads: {
    label: "UniConnect library uploads",
    uri: () => env.LIBRARY_MONGODB_URI,
    database: () => env.LIBRARY_MONGODB_DB,
    client: null,
    connecting: null,
    downUntil: 0,
    lastError: null,
    readOnly: false,
  } as Source,
};

type SourceName = keyof typeof sources;

async function connect(name: SourceName): Promise<MongoClient> {
  const source = sources[name];
  if (source.client) return source.client;
  if (source.connecting) return source.connecting;
  if (source.lastError && Date.now() < source.downUntil) throw source.lastError;

  source.connecting = (async () => {
    const created = new MongoClient(source.uri(), {
      // A library request must fail fast rather than hang a mobile screen for 30 seconds.
      serverSelectionTimeoutMS: 8_000,
      connectTimeoutMS: 8_000,
      socketTimeoutMS: 15_000,
      maxPoolSize: 5,
      readPreference: source.readOnly ? "secondaryPreferred" : "primary",
      retryWrites: !source.readOnly,
      appName: source.readOnly ? "uniconnect-api-library-read" : "uniconnect-api-library-uploads",
    });
    try {
      await created.connect();
    } catch (error) {
      // A client that never connected still runs a topology monitor that goes on dialling the
      // cluster in the background. Dropping the reference does not stop it, so close it here -
      // otherwise every failed request leaves another one hammering a database that is down.
      await created.close().catch(() => {});
      throw error;
    }
    logger.info("Connected to a library database", { source: source.label, db: source.database() });
    source.client = created;
    return created;
  })();

  try {
    const connected = await source.connecting;
    source.downUntil = 0;
    source.lastError = null;
    return connected;
  } catch (error) {
    // Let a later request try again, but not the very next one: see RETRY_AFTER_MS.
    source.connecting = null;
    source.client = null;
    source.lastError = error instanceof Error ? error : new Error(String(error));
    source.downUntil = Date.now() + RETRY_AFTER_MS;
    logger.warn("A library database is unreachable", {
      source: source.label,
      error: source.lastError.message,
      retryInSeconds: RETRY_AFTER_MS / 1_000,
    });
    throw source.lastError;
  } finally {
    if (source.client) source.connecting = null;
  }
}

async function database(name: SourceName): Promise<Db> {
  const connected = await connect(name);
  return connected.db(sources[name].database());
}

/**
 * Exclutch's notes / past-papers collection. Treat every handle returned here as read-only:
 * it is another project's data and this API must never write to it.
 */
export async function libraryCollection(): Promise<Collection> {
  const db = await database("exclutch");
  return db.collection(env.EXCLUTCH_NOTES_COLLECTION);
}

/** This project's own collection of member uploads. Read and write. */
export async function uploadsCollection<T extends Document = Document>(): Promise<Collection<T>> {
  const db = await database("uploads");
  return db.collection<T>(env.LIBRARY_UPLOADS_COLLECTION);
}

/** Called on shutdown so the process can exit without waiting on an idle socket. */
export async function disconnectLibrary(): Promise<void> {
  for (const source of Object.values(sources)) {
    const open = source.client;
    source.client = null;
    source.connecting = null;
    source.downUntil = 0;
    source.lastError = null;
    if (open) await open.close();
  }
}
