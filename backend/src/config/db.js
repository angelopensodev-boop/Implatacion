// src/config/db.js
// Pool de conexiones MySQL con mysql2/promise

const mysql = require('mysql2/promise');
const path  = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const pool = mysql.createPool({
  host:     process.env.DB_HOST,
  port:     Number(process.env.DB_PORT) || 3306,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Prueba automática de conexión al arrancar
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ MySQL conectado a:', process.env.DB_NAME);
    connection.release();
  } catch (error) {
    console.error('❌ Error al conectar a MySQL:', error.message);
    process.exit(1);
  }
}

module.exports = { pool, testConnection };
