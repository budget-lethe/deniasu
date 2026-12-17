// database.js
const mysql = require('mysql2/promise');

// Create the connection pool (settings from environment variables, see .env.example)
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'deniasu',
  waitForConnections: true,
  connectionLimit: 100, // Adjust this based on your needs
  queueLimit: 0
});

// Export the pool so other files can use it
module.exports = pool;
