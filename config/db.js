const mysql = require('mysql2/promise');
require('dotenv').config();

// Create connection pools for different user roles
const createPool = (user, password) => {
    return mysql.createPool({
        host: process.env.DB_HOST || 'localhost',
        user: user,
        password: password,
        database: process.env.DB_NAME || 'EventManagementDB_Core',
        port: process.env.DB_PORT || 3306,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
    });
};

// Default pool (app_user)
const defaultPool = createPool(
    process.env.DB_USER || 'app_user',
    process.env.DB_PASSWORD || 'user123'
);

// Organizer admin pool
const orgAdminPool = createPool(
    process.env.DB_ORG_ADMIN_USER || 'org_admin',
    process.env.DB_ORG_ADMIN_PASSWORD || 'admin123'
);

// Analyst pool (read-only)
const analystPool = createPool(
    process.env.DB_ANALYST_USER || 'data_analyst',
    process.env.DB_ANALYST_PASSWORD || 'analyst123'
);

// Get pool based on role
const getPool = (role) => {
    switch(role) {
        case 'organizer':
            return orgAdminPool;
        case 'analyst':
            return analystPool;
        default:
            return defaultPool;
    }
};

module.exports = {
    defaultPool,
    orgAdminPool,
    analystPool,
    getPool
};

