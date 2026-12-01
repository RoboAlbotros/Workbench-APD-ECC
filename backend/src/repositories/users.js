"use strict";

/*
  Shared named users (DEC-021). Interim control pending SPRINT-008 Entra SSO:
  the Settings user list moves from per-browser localStorage to dbo.AppUsers so
  every PC sees and authenticates against one list. AccessCode is a prototype
  PIN stored plaintext, matching the browser copy it replaces — never a
  production control. Rows are soft-deactivated (IsActive = 0), not deleted.
*/

function loadMssql() {
  try {
    return require("mssql");
  } catch {
    return null;
  }
}

function makeRequest(sql, connection) {
  if (connection && typeof connection.request === "function") {
    return connection.request();
  }
  return new sql.Request(connection);
}

function emptyToNull(value) {
  const text = String(value == null ? "" : value).trim();
  return text ? text : null;
}

const VALID_USER_TYPES = new Set(["admin", "adminGlobal", "adminStaff", "readOnly"]);

function normalizeUserType(value) {
  return VALID_USER_TYPES.has(value) ? value : "readOnly";
}

function roleCodeForUserType(userType) {
  return userType === "readOnly" ? "limited" : "admin";
}

function mapUserRow(row) {
  const userName = String(row.UserName || "").trim();
  const displayName = String(row.DisplayName || "").trim();
  return {
    id: String(row.AppUserId),
    name: userName,
    // DisplayName is NOT NULL in SQL; UserName is stored there when no real
    // display name was provided. Return "" in that case so the UI keeps its
    // existing "no display name" behavior.
    displayName: displayName === userName ? "" : displayName,
    email: String(row.EmailAddress || "").trim().toLowerCase(),
    userType: normalizeUserType(String(row.UserType || "").trim()),
    accessCode: String(row.AccessCode || ""),
    isSeed: Boolean(row.IsSeed),
  };
}

async function listUsers(pool) {
  const sql = loadMssql();
  if (!sql) throw new Error("mssql driver is not installed.");
  const result = await makeRequest(sql, pool).query(`
    SELECT AppUserId, UserName, DisplayName, EmailAddress, UserType, AccessCode, IsSeed
    FROM dbo.AppUsers
    WHERE IsActive = 1
      AND UserName IS NOT NULL
      AND AccessCode IS NOT NULL
    ORDER BY UserName
  `);
  return result.recordset.map(mapUserRow);
}

async function upsertUser(sql, connection, user) {
  const userName = emptyToNull(user.name);
  const accessCode = String(user.accessCode || "");
  if (!userName || accessCode.length < 4) return null;
  const userType = normalizeUserType(user.userType);
  const displayName = emptyToNull(user.displayName) || userName;
  const email = emptyToNull(String(user.email || "").toLowerCase());

  const request = makeRequest(sql, connection);
  request.input("UserName", sql.NVarChar(40), userName);
  request.input("DisplayName", sql.NVarChar(160), displayName);
  request.input("EmailAddress", sql.NVarChar(254), email);
  request.input("UserType", sql.NVarChar(20), userType);
  request.input("AccessCode", sql.NVarChar(80), accessCode);
  request.input("RoleCode", sql.NVarChar(40), roleCodeForUserType(userType));
  await request.query(`
    MERGE dbo.AppUsers AS target
    USING (SELECT @UserName AS UserName) AS source
    ON target.UserName = source.UserName
    WHEN MATCHED THEN UPDATE SET
      DisplayName = @DisplayName,
      EmailAddress = @EmailAddress,
      UserType = @UserType,
      AccessCode = @AccessCode,
      SecurityRoleId = (SELECT SecurityRoleId FROM dbo.SecurityRoles WHERE RoleCode = @RoleCode),
      IsActive = 1,
      UpdatedAtUtc = SYSUTCDATETIME()
    WHEN NOT MATCHED THEN INSERT
      (SecurityRoleId, DisplayName, EmailAddress, UserName, AccessCode, UserType, IsSeed)
    VALUES (
      (SELECT SecurityRoleId FROM dbo.SecurityRoles WHERE RoleCode = @RoleCode),
      @DisplayName, @EmailAddress, @UserName, @AccessCode, @UserType, 0
    );
  `);
  return userName;
}

async function deactivateUsersNotInSet(sql, connection, keptUserNames) {
  if (!keptUserNames.length) {
    // An empty replacement set is treated as invalid rather than deactivating
    // every user (which would lock named sign-in out everywhere).
    throw new Error("users-array-empty");
  }
  const request = makeRequest(sql, connection);
  const names = keptUserNames.map((userName, index) => {
    const param = `keptUser${index}`;
    request.input(param, sql.NVarChar(40), userName);
    return `@${param}`;
  });
  await request.query(`
    UPDATE dbo.AppUsers
    SET IsActive = 0, UpdatedAtUtc = SYSUTCDATETIME()
    WHERE IsActive = 1
      AND UserName IS NOT NULL
      AND UserName NOT IN (${names.join(", ")})
  `);
}

async function replaceUsers(pool, users) {
  const sql = loadMssql();
  if (!sql) throw new Error("mssql driver is not installed.");
  const kept = [];
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    for (const user of users) {
      const userName = await upsertUser(sql, transaction, user);
      if (userName) kept.push(userName);
    }
    await deactivateUsersNotInSet(sql, transaction, kept);
    await transaction.commit();
    return kept;
  } catch (error) {
    try {
      await transaction.rollback();
    } catch {
      /* ignore rollback failure after a failed transaction */
    }
    throw error;
  }
}

module.exports = {
  listUsers,
  replaceUsers,
};
