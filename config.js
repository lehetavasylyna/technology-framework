const { exit } = require("node:process");

function die(msg) {
  console.error("CONFIG ERROR:", msg);
  exit(1);
}

const PORT_RAW = process.env.PORT || 8080;
const HOSTNAME = process.env.HOSTNAME || "localhost";
const NODE_ENV = process.env.NODE_ENV || "development";

if (!PORT_RAW) die("PORT is required");
if (!HOSTNAME) die("HOSTNAME is required");
if (!NODE_ENV) die("NODE_ENV is required (development|production)");

const PORT = Number(PORT_RAW);
if (!Number.isInteger(PORT) || PORT <= 0 || PORT > 65535)
  die("PORT must be an integer between 1 and 65535");

if (!["development", "production"].includes(NODE_ENV))
  die('NODE_ENV must be either "development" or "production"');

module.exports = {
  PORT,
  HOSTNAME,
  NODE_ENV,
};
