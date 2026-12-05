import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDbTransport } from "../config/dbSsl";

const saved = { ...process.env };

afterEach(() => {
    process.env = { ...saved };
});

beforeEach(() => {
    process.env.DB_HOST = "db.example.test";
    delete process.env.DB_SSL_CA;
});

describe("getDbTransport", () => {
    // Only the plain connection of DB_SSL=off, on a trusted network, may fetch the server's key
    it("uses the default when DB_SSL is not set", () => {
        delete process.env.DB_SSL;

        expect(getDbTransport("off")).toEqual({ allowPublicKeyRetrieval: true });
        expect(getDbTransport("verify")).toEqual({
            ssl: { rejectUnauthorized: true, verifyIdentity: true }
        });
    });

    it("lets DB_SSL override the default, in any case", () => {
        process.env.DB_SSL = "VERIFY";
        expect(getDbTransport("off")).toEqual({
            ssl: { rejectUnauthorized: true, verifyIdentity: true }
        });

        process.env.DB_SSL = "off";
        expect(getDbTransport("verify")).toEqual({ allowPublicKeyRetrieval: true });
    });

    it("always checks the certificate and its host name when TLS is on", () => {
        process.env.DB_SSL = "verify";

        expect(getDbTransport("off").ssl).toMatchObject({
            rejectUnauthorized: true,
            verifyIdentity: true
        });
    });

    it("refuses an IP address, which no certificate name can be checked against", () => {
        process.env.DB_SSL = "verify";
        process.env.DB_HOST = "10.0.0.5";

        expect(() => getDbTransport("off")).toThrow(/host name/);
    });

    it("allows an IP address without TLS", () => {
        process.env.DB_SSL = "off";
        process.env.DB_HOST = "10.0.0.5";

        expect(getDbTransport("verify")).toEqual({ allowPublicKeyRetrieval: true });
    });

    it("reads the CA certificate from DB_SSL_CA", () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dbssl-"));
        const caFile = path.join(dir, "ca.pem");

        fs.writeFileSync(caFile, "-----BEGIN CERTIFICATE-----\ntest\n-----END CERTIFICATE-----\n");
        process.env.DB_SSL = "verify";
        process.env.DB_SSL_CA = caFile;

        expect(getDbTransport("off").ssl).toEqual({
            rejectUnauthorized: true,
            verifyIdentity: true,
            ca: fs.readFileSync(caFile, "utf8")
        });
    });

    it.each(["insecure", "true", "required"])("refuses the unknown mode %s", (mode) => {
        process.env.DB_SSL = mode;

        expect(() => getDbTransport("off")).toThrow(/DB_SSL must be/);
    });
});
