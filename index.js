require('dotenv').config();
const express = require('express');
const axios = require('axios');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;
const CMC_KEY = process.env.CMC_PRO_API_KEY;
const CMC_BASE = 'https://pro-api.coinmarketcap.com/v1';

// create DB pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'cryptoinvestment',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// helper: ensure cryptocurrencies table has entry for symbol, return id
async function ensureCrypto(conn, cmc_id, symbol, name, slug) {
  const [rows] = await conn.query('SELECT id FROM cryptocurrencies WHERE symbol = ? LIMIT 1', [symbol]);
  if(rows.length) return rows[0].id;
  const [r] = await conn.query(
    'INSERT INTO cryptocurrencies (cmc_id, symbol, name, slug, last_updated) VALUES (?,?,?,?,NOW())',
    [cmc_id || null, symbol, name || symbol, slug || symbol]
  );
  return r.insertId;
}

app.get('/api/quotes', async (req, res) => {
  const symbols = req.query.symbols || 'BTC';
  try {
    // consultar CMC
    const resp = await axios.get(`${CMC_BASE}/cryptocurrency/quotes/latest`, {
      headers: { 'X-CMC_PRO_API_KEY': CMC_KEY },
      params: { symbol: symbols, convert: 'USD' },
      timeout: 10000
    });
    const data = resp.data.data;

    // persistir cada moneda en price_history
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      for (const key of Object.keys(data)) {
        const coin = data[key];
        const cmc_id = coin.id || null;
        const symbol = coin.symbol;
        const name = coin.name;
        const quote = coin.quote?.USD || {};
        const price = quote.price || 0;
        const vol = quote.volume_24h || null;
        const market_cap = quote.market_cap || null;
        const p1 = quote.percent_change_1h || null;
        const p24 = quote.percent_change_24h || null;
        const p7 = quote.percent_change_7d || null;
        const fetched_at = quote.last_updated ? new Date(quote.last_updated) : new Date();

        const cryptoId = await ensureCrypto(conn, cmc_id, symbol, name, coin.slug);

        await conn.query(
          `INSERT INTO price_history
            (cryptocurrency_id, price, volume_24h, market_cap, percent_change_1h, percent_change_24h, percent_change_7d, fetched_at, source)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [cryptoId, price, vol, market_cap, p1, p24, p7, fetched_at, 'coinmarketcap']
        );
      }
      await conn.commit();
    } catch(err) {
      await conn.rollback();
      console.error('DB transaction error', err);
    } finally {
      conn.release();
    }

    res.json({ ok: true, data });
  } catch (error) {
    console.error('CMC error', error.response?.data || error.message);
    res.status(500).json({ ok:false, error: error.message, details: error.response?.data });
  }
});

// endpoint history
app.get('/api/history', async (req, res) => {
  const symbol = (req.query.symbol || '').toUpperCase();
  const limit = parseInt(req.query.limit || '100', 10);
  const from = req.query.from || null;
  const to = req.query.to || null;

  try {
    const conn = await pool.getConnection();
    try {
      // obtener id crypto
      const [rows] = await conn.query('SELECT id FROM cryptocurrencies WHERE symbol = ? LIMIT 1', [symbol]);
      if(rows.length === 0) {
        return res.json({ ok:true, data: [] });
      }
      const cryptoId = rows[0].id;

      let sql = `SELECT price, volume_24h, fetched_at FROM price_history WHERE cryptocurrency_id = ?`;
      const params = [cryptoId];
      if(from && to) {
        sql += ' AND fetched_at BETWEEN ? AND ?';
        params.push(from, to);
      }
      sql += ' ORDER BY fetched_at DESC LIMIT ?';
      params.push(limit);

      const [hist] = await conn.query(sql, params);
      return res.json({ ok:true, data: hist.reverse() }); // enviar ascendente
    } finally {
      conn.release();
    }
  } catch(err) {
    console.error(err);
    res.status(500).json({ ok:false, error: err.message });
  }
});

app.listen(PORT, ()=> console.log(`Backend running on ${PORT}`));
