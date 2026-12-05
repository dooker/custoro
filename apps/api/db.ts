import mysql from "mysql2/promise";
import { getDbTransport } from "./config/dbSsl";

const pools: Record<string, mysql.Pool> = {};

export const getPool = (database: string) => {
    if (!database) {
        throw new Error("Database name is required for pool creation");
    }

    if (!pools[database]) {
        pools[database] = mysql.createPool({
            host: process.env.DB_HOST,
            port: parseInt(process.env.DB_PORT || "3306", 10),
            user: process.env.DB_USERNAME,
            password: process.env.DB_PASSWORD,
            database,
            waitForConnections: true,
            connectionLimit: 10,
            // A request waits for a free connection, but the line is limited (0 would be
            // unlimited): when the database is slow the next requests fail at once instead of
            // piling up in memory
            queueLimit: 100,
            // A database that does not answer fails the query after 10 s instead of never
            connectTimeout: 10000,
            // Keeps idle connections open through firewalls and load balancers that drop quiet ones
            enableKeepAlive: true,
            dateStrings: true,
            // Prices, quantities and VAT are DECIMAL columns, which mysql2 returns as strings
            // unless asked; the API and the web app work with numbers
            decimalNumbers: true,
            // Plain by default (the database sits on a private Docker network); set DB_SSL=verify
            // when it is reached over a network you do not control, see config/dbSsl.js
            ...getDbTransport("off")
        });

        console.log(`Created new pool for DB: ${database}`);
    }

    return pools[database];
};

// Waits for the queries that are running, then closes every connection. Used when the API stops.
export const closePools = async () => {
    await Promise.all(Object.values(pools).map((pool) => pool.end()));
};
