import Database from "better-sqlite3";
import * as fs from "fs";
import * as path from "path";

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, "arcguard.sqlite3");
const schemaPath = path.join(__dirname, "schema.sql");

const db = new Database(dbPath);
const schema = fs.readFileSync(schemaPath, "utf-8");
db.exec(schema);

console.log(`Initialized database at ${dbPath}`);
db.close();
