// Simple database connection test script
const mysql = require('mysql2/promise');
require('dotenv').config();

async function testConnection() {
    console.log('Testing database connections...\n');
    
    const configs = [
        { name: 'app_user (default)', user: process.env.DB_USER || 'app_user', password: process.env.DB_PASSWORD || 'user123' },
        { name: 'org_admin', user: process.env.DB_ORG_ADMIN_USER || 'org_admin', password: process.env.DB_ORG_ADMIN_PASSWORD || 'admin123' },
        { name: 'data_analyst', user: process.env.DB_ANALYST_USER || 'data_analyst', password: process.env.DB_ANALYST_PASSWORD || 'analyst123' }
    ];
    
    for (const config of configs) {
        try {
            const connection = await mysql.createConnection({
                host: process.env.DB_HOST || 'localhost',
                user: config.user,
                password: config.password,
                database: process.env.DB_NAME || 'EventManagementDB_Core',
                port: process.env.DB_PORT || 3306
            });
            
            // Test query
            const [rows] = await connection.execute('SELECT COUNT(*) as count FROM Organizer');
            console.log(`✅ ${config.name}: Connected successfully (Found ${rows[0].count} organizers)`);
            
            await connection.end();
        } catch (error) {
            console.log(`❌ ${config.name}: Connection failed`);
            console.log(`   Error: ${error.message}`);
            if (error.code === 'ER_ACCESS_DENIED_ERROR') {
                console.log('   → User/password incorrect or user doesn\'t exist');
            } else if (error.code === 'ECONNREFUSED') {
                console.log('   → MySQL server is not running or wrong host/port');
            } else if (error.code === 'ER_BAD_DB_ERROR') {
                console.log('   → Database does not exist. Run db_Script.sql first!');
            }
        }
    }
    
    console.log('\n--- Testing User Lookups ---\n');
    
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'app_user',
            password: process.env.DB_PASSWORD || 'user123',
            database: process.env.DB_NAME || 'EventManagementDB_Core',
            port: process.env.DB_PORT || 3306
        });
        
        // Test Organizer
        const [orgs] = await connection.execute('SELECT * FROM Organizer WHERE email = ?', ['priya.sharma@college.edu']);
        console.log(`Organizer lookup: ${orgs.length > 0 ? '✅ Found' : '❌ Not found'}`);
        
        // Test Participant
        const [parts] = await connection.execute('SELECT * FROM Participant WHERE email = ?', ['aditya.v@gmail.com']);
        console.log(`Participant lookup: ${parts.length > 0 ? '✅ Found' : '❌ Not found'}`);
        
        // Test Volunteer
        const [vols] = await connection.execute('SELECT * FROM Volunteer WHERE email = ?', ['rajesh.s@volunteer.com']);
        console.log(`Volunteer lookup: ${vols.length > 0 ? '✅ Found' : '❌ Not found'}`);
        
        await connection.end();
    } catch (error) {
        console.log(`❌ User lookup test failed: ${error.message}`);
    }
}

testConnection().catch(console.error);

