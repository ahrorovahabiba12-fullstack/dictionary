import "dotenv/config";

import { defineConfig } from "prisma/config";

const isTest = process.env.NODE_ENV === "test";

export default defineConfig({
    schema: "prisma/schema.prisma",
    migrations: {
        path: "prisma/migrations",
    },
    datasource: {
        url: isTest
            ? process.env.TEST_DB_URL
            : process.env.DB_URI,
        shadowDatabaseUrl: isTest
            ? undefined
            : process.env.SHADOW_DATABASE_URL,
    },
});
