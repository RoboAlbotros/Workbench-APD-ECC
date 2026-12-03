"use strict";

/**
 * SQL connection (SPRINT-007). Reads environment names only.
 * Does not connect until connect() is called. Password stays in process env.
 */

function readSqlConfig() {
  // SQL_USER may be DOMAIN\name for Windows (NTLM) authentication.
  // SQL_DOMAIN overrides the domain parsed from SQL_USER when set.
  const rawUser = process.env.SQL_USER || "TBD";
  let domain = process.env.SQL_DOMAIN || "";
  let user = rawUser;
  const slash = rawUser.indexOf("\\");
  if (slash > 0) {
    if (!domain) domain = rawUser.slice(0, slash);
    user = rawUser.slice(slash + 1);
  }
  const authentication = (process.env.SQL_AUTHENTICATION || "sql").trim().toLowerCase();
  return {
    server: process.env.SQL_SERVER || "TBD",
    database: process.env.SQL_DATABASE || "CjisApplicantTracker",
    authentication,
    domain,
    user,
    rawUser,
    password: process.env.SQL_PASSWORD || "",
    port: Number(process.env.SQL_PORT || 1433),
    encrypt: process.env.SQL_ENCRYPT !== "false",
    trustServerCertificate: process.env.SQL_TRUST_SERVER_CERTIFICATE === "true",
  };
}

function isConfigured(config) {
  return Boolean(
    config.server &&
      config.server !== "TBD" &&
      config.user &&
      config.user !== "TBD" &&
      config.password &&
      config.password !== "TBD",
  );
}

function loadMssql() {
  try {
    return require("mssql");
  } catch {
    return null;
  }
}

function createDb() {
  const config = readSqlConfig();
  let pool = null;
  let lastError = "";

  return {
    configured: isConfigured(config),
    server: config.server,
    database: config.database,
    encrypt: config.encrypt,
    trustServerCertificate: config.trustServerCertificate,
    driverLoaded: Boolean(loadMssql()),
    lastError() {
      return lastError;
    },
    async connect() {
      lastError = "";
      if (!isConfigured(config)) {
        lastError =
          "SQL_SERVER / SQL_USER / SQL_PASSWORD are not set (copy backend/.env.example to backend/.env).";
        return null;
      }
      const sql = loadMssql();
      if (!sql) {
        lastError = "npm package mssql is not installed. From backend/ run: npm install";
        return null;
      }
      if (pool && pool.connected) return pool;
      try {
        const poolConfig = {
          server: config.server,
          database: config.database,
          port: config.port,
          options: {
            encrypt: config.encrypt,
            trustServerCertificate: config.trustServerCertificate,
            enableArithAbort: true,
          },
        };
        if (config.authentication === "windows" && config.domain) {
          // Windows (NTLM) authentication for DOMAIN\user service accounts.
          poolConfig.authentication = {
            type: "ntlm",
            options: {
              domain: config.domain,
              userName: config.user,
              password: config.password,
            },
          };
        } else {
          poolConfig.user = config.rawUser;
          poolConfig.password = config.password;
        }
        pool = new sql.ConnectionPool(poolConfig);
        await pool.connect();
        return pool;
      } catch (error) {
        lastError = error.message || String(error);
        pool = null;
        return null;
      }
    },
  };
}

module.exports = { createDb, createDbPlaceholder: createDb, readSqlConfig };
