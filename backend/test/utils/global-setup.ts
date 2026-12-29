// import { PrismaClient } from '../../generated/prisma/client';
// import { PrismaPg } from '@prisma/adapter-pg';

// export default async function globalSetup() {
//     const adapter = new PrismaPg({
//         connectionString: process.env.DATABASE_URL,
//     });

//     const prisma = new PrismaClient({ adapter });

//     const dbName = 'dictionary_test';

//     await prisma.$connect();

//     await prisma.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${dbName}"`);

//     await prisma.$executeRawUnsafe(`CREATE DATABASE "${dbName}"`);

//     await prisma.$disconnect();

// }

///----------------------------------------------------------------


import 'dotenv/config';

export default async function globalSetup() {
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

    console.log('Test database verified: n29_test');
}

/////////-----------------------------------------------------

// import { Client } from 'pg';

// export default async function globalSetup() {
//     const db = new Client({
//         connectionString: process.env.DATABASE_URL,
//         database: 'postgres',
//     });

//     await db.connect();

//     const dbName = 'dictionary_test';

//     try {
//         await db.query(`DROP DATABASE IF EXISTS "${dbName}"`);
//         await db.query(`CREATE DATABASE "${dbName}"`);
//     } finally {
//         await db.end();
//     }
// }