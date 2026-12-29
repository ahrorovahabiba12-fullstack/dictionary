import 'dotenv/config';

export function getTestDatabaseUrl(): string {
    const testDbUrl = process.env.TEST_DB_URL;

    if (!testDbUrl) {
        throw new Error('TEST_DB_URL is not defined');
    }

    const databaseName = new URL(testDbUrl).pathname.slice(1);

    if (databaseName !== 'n29_test') {
        throw new Error(
            `Unsafe test database: ${databaseName}. Expected n29_test.`,
        );
    }

    return testDbUrl;
}