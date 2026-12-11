import { Pool } from "pg";

export const testDatabase = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 1,
});

export async function getTestDatabaseName(): Promise<string> {
  const result = await testDatabase.query<{ database_name: string }>(
    "SELECT current_database() AS database_name",
  );
  const databaseName = result.rows[0]?.database_name;

  if (!databaseName?.endsWith("_test")) {
    throw new Error(
      "Refusing to use a database whose name does not end with _test",
    );
  }

  return databaseName;
}

export async function resetTestDatabase(): Promise<void> {
  await getTestDatabaseName();

  const result = await testDatabase.query<{ table_name: string }>(
    `SELECT format('%I.%I', schemaname, tablename) AS table_name
     FROM pg_tables
     WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
  );

  if (result.rows.length === 0) {
    return;
  }

  const tableNames = result.rows.map(({ table_name }) => table_name).join(", ");
  await testDatabase.query(
    `TRUNCATE TABLE ${tableNames} RESTART IDENTITY CASCADE`,
  );
}
