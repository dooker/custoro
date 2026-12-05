// TLS for database connections, shared by the API (db.ts) and the migrations (database.js).
//
// DB_SSL=verify  encrypted, and the server certificate must be signed by a trusted CA and name
//                DB_HOST. A certificate from a public CA works as is; for a self-signed one
//                (MySQL's default) point DB_SSL_CA at the CA certificate (PEM), e.g. the
//                server's ca.pem. DB_HOST must be the host name in the certificate; an IP
//                address cannot be checked. MySQL's auto-generated certificates name no host,
//                so they never pass: give the server a certificate for its name, or use
//                DB_SSL=off where the network between app and database is trusted.
// DB_SSL=off     no TLS, for a database on the same host or a private Docker network. There
//                mysql2 may fetch the server's RSA key, which MySQL 8.4 needs whenever it has no
//                cached login for a user (after a restart, a new user or a password change);
//                mysql2 3.26+ refuses that unless allowed, since a key fetched over a network
//                you do not trust could be someone else's.
//
// Unset, DB_SSL is "verify" in production (NODE_ENV=production) and "off" elsewhere (dev, CI,
// tests), for the API and the migrations alike: a production install that leaves it out gets the
// checked connection, and "off" is always someone's choice (docker-compose.prod.yml sets it for
// its private network).
//
// There is deliberately no "encrypt but don't check" mode: without the check anyone between
// the app and the database can read the traffic, password included.
const fs = require("fs");
const net = require("net");

const modes = ["verify", "off"];

const getDbSsl = () => {
    const defaultMode = process.env.NODE_ENV === "production" ? "verify" : "off";
    const mode = String(process.env.DB_SSL || defaultMode).toLowerCase();

    if (!modes.includes(mode)) {
        throw new Error(`DB_SSL must be "verify" or "off", not "${process.env.DB_SSL}"`);
    }

    if (mode === "off") {
        return undefined;
    }

    const caPath = process.env.DB_SSL_CA;

    if (net.isIP(process.env.DB_HOST || "")) {
        throw new Error(
            "DB_SSL=verify needs the database's host name in DB_HOST, not an IP address, so the certificate can be checked"
        );
    }

    return {
        rejectUnauthorized: true,
        // mysql2 only compares the certificate with the host name when asked to
        verifyIdentity: true,
        ...(caPath ? { ca: fs.readFileSync(caPath, "utf8") } : {})
    };
};

// The connection options for DB_SSL: checked TLS, or the trusted plain connection that may fetch
// the server's key (MariaDB, the hosted database, ignores that option)
const getDbTransport = () => {
    const ssl = getDbSsl();

    return ssl ? { ssl } : { allowPublicKeyRetrieval: true };
};

module.exports = { getDbTransport };
