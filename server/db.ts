import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../drizzle/schema";

const databaseUrl = process.env.DATABASE_URL;

export const db: any = databaseUrl
  ? drizzle(neon(databaseUrl), { schema })
  : null;

export { schema };
