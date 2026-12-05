import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDbSsl, getDbTransport } from "../config/dbSsl";

const saved = { ...process.env };

afterEach(() => {
    process.env = { ...saved };
});

beforeEach(() => {
    process.env.DB_HOST = "db.example.test";
    delete process.env.DB_SSL_CA;
});

describe("getDbSsl", () => {
    it("uses the default when DB_SSL is not set", () => {
        delete process.env.DB_SSL;

        expect(getDbSsl("off")).toBeUndefined();
        expect(getDbSsl("verify")).toEqual({ rejectUnauthorized: true, verifyIdentity: true });
    });

    it("lets DB_SSL override the default, in any case", () => {
        process.env.DB_SSL = "VERIFY";
        expect(getDbSsl("off")).toEqual({ rejectUnauthorized: true, verifyIdentity: true });

        process.env.DB_SSL = "off";
        expect(getDbSsl("verify")).toBeUndefined();
    });

    it("always checks the certificate and its host name when TLS is on", () => {
        process.env.DB_SSL = "verify";

        expect(getDbSsl("off")).toMatchObject({ rejectUnauthorized: true, verifyIdentity: true });
    });

    it("refuses an IP address, which no certificate name can be checked against", () => {
        process.env.DB_SSL = "verify";
        process.env.DB_HOST = "10.0.0.5";

        expect(() => getDbSsl("off")).toThrow(/host name/);
    });

    it("allows an IP address without TLS", () => {
        process.env.DB_SSL = "off";
        process.env.DB_HOST = "10.0.0.5";

        expect(getDbSsl("verify")).toBeUndefined();
    });

    it("reads the CA certificate from DB_SSL_CA", () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dbssl-"));
        const caFile = path.join(dir, "ca.pem");

        fs.writeFileSync(caFile, "-----BEGIN CERTIFICATE-----\ntest\n-----END CERTIFICATE-----\n");
        process.env.DB_SSL = "verify";
        process.env.DB_SSL_CA = caFile;

        expect(getDbSsl("off")).toEqual({
            rejectUnauthorized: true,
            verifyIdentity: true,
            ca: fs.readFileSync(caFile, "utf8")
        });
    });

    it.each(["insecure", "true", "required"])("refuses the unknown mode %s", (mode) => {
        process.env.DB_SSL = mode;

        expect(() => getDbSsl("off")).toThrow(/DB_SSL must be/);
    });
});

// mysql2 3.26 no longer fetches MySQL 8.4's RSA key over a plain connection (the first login after
// the server starts needs it for caching_sha2_password), so every query failed with
// PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED. DB_SSL=off already says the network is trusted: there it may

describe("getDbTransport", () => {
    it("lets mysql2 fetch the server's key where DB_SSL=off trusts the network", () => {
        process.env.DB_SSL = "off";

        expect(getDbTransport("verify")).toEqual({ allowPublicKeyRetrieval: true });
    });

    it("keeps TLS strict and never fetches the key over it", () => {
        process.env.DB_SSL = "verify";

        expect(getDbTransport("off")).toEqual({
            ssl: { rejectUnauthorized: true, verifyIdentity: true }
        });
    });
});
