const { createServer } = require("node:http");
const { URL } = require("node:url");
const config = require("./config");
const process = require("node:process");

const PORT = config.PORT || 8080;
const HOSTNAME = config.HOSTNAME || "localhost";
const NODE_ENV = config.NODE_ENV || development;

let BOOKS = [{ id: 1, title: "Kobzar", author: "Shevchenko", year: 1840 }];

function formatDate(d) {
  const pad = (n) => String(n).padStart(2, "0");
  const DD = pad(d.getDate());
  const MM = pad(d.getMonth() + 1);
  const YYYY = d.getFullYear();
  const HH = pad(d.getHours());
  const mm = pad(d.getMinutes());
  const ss = pad(d.getSeconds());
  return `${DD}.${MM}.${YYYY} ${HH}:${mm}:${ss}`;
}

function logLine(level, message) {
  const ts = formatDate(new Date());
  console.log(`[${ts}] [${level}] - - > ${message}`);
}

function sendJSON(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function parseIdFromPath(pathname) {
  const parts = pathname.split("/").filter(Boolean); // ['books','2']
  if (parts.length === 2 && parts[0] === "books") return Number(parts[1]);
  return null;
}

function getRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
      if (body.length > 1e6) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function parseIdFromPath(pathname) {
  const parts = pathname.split("/").filter(Boolean); // ['books','2']
  if (parts.length === 2 && parts[0] === "books") {
    const id = Number(parts[1]);
    if (Number.isInteger(id) && id > 0) return id;
  }
  return null;
}

const server = createServer(async (req, res) => {
  const start = Date.now();
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;

  res.on("finish", () => {
    const duration = Date.now() - start;
    const method = req.method;
    const path = pathname;
    const status = res.statusCode;
    const msg = `${method} ${path} | Status: ${status} | ${duration}ms`;

    if (NODE_ENV === "development") {
      logLine("INFO", msg);
    } else {
      if (status >= 400) logLine("ERROR", msg);
    }
  });

  try {
    console.log(
      new Date().toISOString(),
      req.method,
      req.url,
      "Host:",
      req.headers.host,
    );

    const method = req.method;
    const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
    const pathname = parsedUrl.pathname;

    if (req.method === "GET" && pathname === "/books") {
      const author = parsedUrl.searchParams.get("author");
      let results = [...BOOKS];
      if (author) {
        results = results.filter((b) =>
          b.author.toLowerCase().includes(author.toLowerCase()),
        );
      }
      return sendJSON(res, 200, { count: results.length, items: results });
    }

    if (req.method === "GET" && pathname.startsWith("/books/")) {
      const id = parseIdFromPath(pathname);
      if (!id) return sendJSON(res, 400, { error: "Invalid id" });
      const found = BOOKS.find((b) => b.id === id);
      if (!found) return sendJSON(res, 404, { error: "Not Found" });
      return sendJSON(res, 200, found);
    }

    if (req.method === "POST" && pathname === "/books") {
      const raw = await getRequestBody(req);
      let data;
      try {
        data = JSON.parse(raw || "{}");
      } catch (err) {
        return sendJSON(res, 400, { error: "Invalid JSON" });
      }
      if (!data.title || !data.author || data.year === undefined)
        return sendJSON(res, 400, {
          error: "title, author and year are required",
        });
      const year = Number(data.year);
      if (!Number.isInteger(year))
        return sendJSON(res, 400, { error: "year must be an integer" });
      const lastId = BOOKS.length ? BOOKS[BOOKS.length - 1].id : 0;
      const nextId = lastId + 1;
      const book = {
        id: nextId,
        title: String(data.title),
        author: String(data.author),
        year,
      };
      BOOKS.push(book);
      return sendJSON(res, 201, { message: "Created", book });
    }

    if (req.method === "PATCH" && pathname.startsWith("/books/")) {
      const id = parseIdFromPath(pathname);
      if (!id) return sendJSON(res, 400, { error: "Invalid id" });
      const index = BOOKS.findIndex((b) => b.id === id);
      if (index === -1) return sendJSON(res, 404, { error: "Not Found" });
      const raw = await getRequestBody(req);
      let updates;
      try {
        updates = JSON.parse(raw || "{}");
      } catch (err) {
        return sendJSON(res, 400, { error: "Invalid JSON" });
      }
      if ("id" in updates) delete updates.id;
      if ("year" in updates) {
        const y = Number(updates.year);
        if (!Number.isInteger(y))
          return sendJSON(res, 400, { error: "year must be an integer" });
        updates.year = y;
      }
      BOOKS[index] = { ...BOOKS[index], ...updates };
      return sendJSON(res, 200, { message: "Updated", book: BOOKS[index] });
    }

    if (req.method === "PUT" && pathname.startsWith("/books/")) {
      const id = parseIdFromPath(pathname);
      if (!id) return sendJSON(res, 400, { error: "Invalid id" });
      const index = BOOKS.findIndex((b) => b.id === id);
      if (index === -1) return sendJSON(res, 404, { error: "Not Found" });
      const raw = await getRequestBody(req);
      let data;
      try {
        data = JSON.parse(raw || "{}");
      } catch (err) {
        return sendJSON(res, 400, { error: "Invalid JSON" });
      }
      if (!data.title || !data.author || data.year === undefined)
        return sendJSON(res, 400, {
          error: "title, author and year are required",
        });
      const year = Number(data.year);
      if (!Number.isInteger(year))
        return sendJSON(res, 400, { error: "year must be an integer" });
      BOOKS[index] = {
        id,
        title: String(data.title),
        author: String(data.author),
        year,
      };
      return sendJSON(res, 200, { message: "Replaced", book: BOOKS[index] });
    }

    if (req.method === "DELETE" && pathname.startsWith("/books/")) {
      const id = parseIdFromPath(pathname);
      if (!id) return sendJSON(res, 400, { error: "Invalid id" });
      const originalLength = BOOKS.length;
      BOOKS = BOOKS.filter((b) => b.id !== id);
      if (BOOKS.length < originalLength)
        return sendJSON(res, 200, { message: "Deleted" });
      return sendJSON(res, 404, { error: "Not Found" });
    }

    if (req.method === "GET" && pathname === "/health") {
      const memory = process.memoryUsage();
      return sendJSON(res, 200, {
        pid: process.pid,
        nodeVersion: process.version,
        platform: process.platform,
        uptime: process.uptime(),
        memoryUsage: memory,
      });
    }

    return sendJSON(res, 404, { error: "Route not found" });
  } catch (err) {
    logLine(
      "ERROR",
      `Unhandled handler error: ${err && err.message ? err.message : String(err)}`,
    );
    return sendJSON(res, 500, { error: "Internal Server Error" });
  }
});

function gracefulShutdown(signal) {
  return new Promise((resolve) => {
    logLine("INFO", `Received ${signal}, starting graceful shutdown`);
    const shutdownTimer = setTimeout(() => {
      logLine("ERROR", "Shutdown timeout reached, forcing exit");
      process.exit(1);
    }, 10000);

    server.close((err) => {
      clearTimeout(shutdownTimer);
      if (err) {
        logLine("ERROR", `Error closing server: ${err.message}`);
        process.exit(1);
      } else {
        logLine("INFO", "Server closed cleanly");
        process.exit(0);
      }
      resolve();
    });
  });
}

process.on("SIGINT", () => {
  gracefulShutdown("SIGINT");
});
process.on("SIGTERM", () => {
  gracefulShutdown("SIGTERM");
});

process.on("uncaughtException", (err) => {
  logLine(
    "ERROR",
    `uncaughtException: ${err && err.message ? err.message : String(err)}`,
  );
  gracefulShutdown("uncaughtException");
});

process.on("unhandledRejection", (reason) => {
  logLine(
    "ERROR",
    `unhandledRejection: ${reason && reason.message ? reason.message : String(reason)}`,
  );
  gracefulShutdown("unhandledRejection");
});

server.listen(PORT, () => {
  console.log("INFO", `Server running at http://localhost:${PORT}/`);
});
