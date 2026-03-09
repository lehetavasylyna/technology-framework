const { createServer } = require("node:http");
const { URL } = require("node:url");

let BOOKS = [{ id: 1, title: "Kobzar", author: "Shevchenko", year: 1840 }];

const PORT = process.env.PORT || 8080;
const HOSTNAME = process.env.HOSTNAME || "localhost";

function sendJSON(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function parseIdFromPath(pathname) {
  const parts = pathname.split("/").filter(Boolean);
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

    if (method === "GET" && pathname === "/books") {
      const author = parsedUrl.searchParams.get("author");
      let results = [...BOOKS];
      if (author) {
        results = results.filter((b) =>
          b.author.toLowerCase().includes(author.toLowerCase()),
        );
      }
      return sendJSON(res, 200, { count: results.length, items: results });
    }

    if (method === "GET" && pathname.startsWith("/books/")) {
      const id = parseIdFromPath(pathname);
      if (!id) return sendJSON(res, 400, { error: "Invalid id" });

      const found = BOOKS.find((b) => b.id === id);
      if (!found) return sendJSON(res, 404, { error: "Not Found" });

      return sendJSON(res, 200, found);
    }

    if (method === "POST" && pathname === "/books") {
      const raw = await getRequestBody(req);
      let data;
      try {
        data = JSON.parse(raw || "{}");
      } catch (err) {
        return sendJSON(res, 400, { error: "Invalid JSON" });
      }

      if (!data.title || !data.author || data.year === undefined) {
        return sendJSON(res, 400, {
          error: "title, author and year are required",
        });
      }
      const year = Number(data.year);
      if (!Number.isInteger(year)) {
        return sendJSON(res, 400, { error: "year must be an integer" });
      }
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

    if (method === "PATCH" && pathname.startsWith("/books/")) {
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

    if (method === "PUT" && pathname.startsWith("/books/")) {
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
      if (!data.title || !data.author || data.year === undefined) {
        return sendJSON(res, 400, {
          error: "title, author and year are required",
        });
      }
      const year = Number(data.year);
      if (!Number.isInteger(year)) {
        return sendJSON(res, 400, { error: "year must be an integer" });
      }
      BOOKS[index] = {
        id,
        title: String(data.title),
        author: String(data.author),
        year,
      };
      return sendJSON(res, 200, { message: "Replaced", book: BOOKS[index] });
    }

    if (method === "DELETE" && pathname.startsWith("/books/")) {
      const id = parseIdFromPath(pathname);
      if (!id) return sendJSON(res, 400, { error: "Invalid id" });
      const originalLength = BOOKS.length;
      BOOKS = BOOKS.filter((b) => b.id !== id);
      if (BOOKS.length < originalLength)
        return sendJSON(res, 200, { message: "Deleted" });
      return sendJSON(res, 404, { error: "Not Found" });
    }

    return sendJSON(res, 404, { error: "Route not found" });
  } catch (err) {
    console.error(err);
    return sendJSON(res, 500, { error: "Internal Server Error" });
  }
});

server.listen(PORT, () => {
  console.log(
    `Server running at http://localhost:${PORT}/ (listening on all interfaces)`,
  );
});
