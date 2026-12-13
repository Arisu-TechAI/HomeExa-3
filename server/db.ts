import fs from "fs";
import path from "path";
import { DATABASE_JSON_PATH, loadDatabaseJsonSync } from "../src/data/seedData.js";

export type DatabaseDialect = "json" | "postgres" | "mysql";
export type SqlDialect = DatabaseDialect;

export interface DatabaseConnectionInfo {
  dialect: DatabaseDialect;
  mode: string;
  externalConnected: boolean;
  sslEnabled: boolean;
  lastConnectionError?: string;
}

class DatabaseManager {
  private readonly dialect: DatabaseDialect = "json";
  private readonly externalConnected = false;
  private readonly sslEnabled = false;
  private initPromise: Promise<void> | null = null;

  private getDisplayMode(): string {
    const rel = path.relative(process.cwd(), DATABASE_JSON_PATH) || "src/data/database.json";
    return `JSON Permanen (${rel})`;
  }

  getInfo(): DatabaseConnectionInfo {
    return {
      dialect: this.dialect,
      mode: this.getDisplayMode(),
      externalConnected: this.externalConnected,
      sslEnabled: this.sslEnabled,
    };
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = Promise.resolve().then(() => {
      loadDatabaseJsonSync(DATABASE_JSON_PATH);
    });
    return this.initPromise;
  }

  async ping(): Promise<{
    ok: boolean;
    dialect: DatabaseDialect;
    mode: string;
    externalConnected: boolean;
    sslEnabled: boolean;
    latencyMs: number;
    checkedAt: string;
    error?: string;
  }> {
    const start = Date.now();
    const checkedAt = new Date().toISOString();
    try {
      await this.init();
      const exists = fs.existsSync(DATABASE_JSON_PATH);
      if (!exists) {
        throw new Error("File database src/data/database.json tidak ditemukan.");
      }
      const raw = fs.readFileSync(DATABASE_JSON_PATH, "utf-8");
      JSON.parse(raw);
      return {
        ok: true,
        dialect: this.dialect,
        mode: this.getDisplayMode(),
        externalConnected: this.externalConnected,
        sslEnabled: this.sslEnabled,
        latencyMs: Math.max(1, Date.now() - start),
        checkedAt,
      };
    } catch (err) {
      return {
        ok: false,
        dialect: this.dialect,
        mode: this.getDisplayMode(),
        externalConnected: this.externalConnected,
        sslEnabled: this.sslEnabled,
        latencyMs: Math.max(1, Date.now() - start),
        checkedAt,
        error: err instanceof Error ? err.message : "Gagal memeriksa file src/data/database.json.",
      };
    }
  }

  async close(): Promise<void> {
    this.initPromise = null;
  }
}

export const db = new DatabaseManager();
