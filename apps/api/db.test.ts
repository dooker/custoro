import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createPool = vi.fn(() => ({}));

vi.mock("mysql2/promise", () => ({ default: { createPool } }));

const { getPool } = await import("./db");

afterEach(() => {
    vi.unstubAllEnvs();
});

beforeEach(() => {
    vi.stubEnv("DB_SSL", undefined);
    vi.spyOn(console, "log").mockImplementation(() => undefined);
});

describe("getPool", () => {
    it("limits how long a connection takes and how many requests wait for one", () => {
        getPool("shop");

        const [options] = createPool.mock.calls[0] as unknown as [Record<string, unknown>];

        expect(options).toMatchObject({
            database: "shop",
            waitForConnections: true,
            connectionLimit: 10,
            connectTimeout: 10000,
            enableKeepAlive: true,
            // Plain outside production when DB_SSL is not set: the server's key may be fetched
            allowPublicKeyRetrieval: true
        });
        expect(options.ssl).toBeUndefined();
        // 0 would let any number of requests wait
        expect(options.queueLimit).toBeGreaterThan(0);
        expect(options.queueLimit).toBeLessThan(Infinity);
    });

    // A production install that leaves DB_SSL out talks to its database over checked TLS, as its
    // migrations do; it used to be plain, password and key fetch included
    it("checks the database's certificate in production when DB_SSL is not set", () => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("DB_HOST", "db.example.test");
        getPool("live");

        const [options] = createPool.mock.calls.at(-1) as unknown as [Record<string, unknown>];

        expect(options.ssl).toEqual({ rejectUnauthorized: true, verifyIdentity: true });
        expect(options.allowPublicKeyRetrieval).toBeUndefined();
    });

    it("opens one pool per database", () => {
        const first = getPool("one");

        expect(getPool("one")).toBe(first);
        expect(() => getPool("")).toThrow("Database name is required");
    });
});
