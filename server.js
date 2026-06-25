const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  database: "foodify",
  host: "localhost",
  port: 5432,
});

// GET all favorites
app.get("/api/favorites", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM favorites ORDER BY created_at DESC"
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST add favorite
app.post("/api/favorites", async (req, res) => {
  const { meal_id, meal_name, meal_thumb, category, area } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO favorites (meal_id, meal_name, meal_thumb, category, area)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (meal_id) DO NOTHING
       RETURNING *`,
      [meal_id, meal_name, meal_thumb, category ?? null, area ?? null]
    );
    res.json(result.rows[0] ?? { already: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE remove favorite
app.delete("/api/favorites/:meal_id", async (req, res) => {
  try {
    await pool.query("DELETE FROM favorites WHERE meal_id = $1", [
      req.params.meal_id,
    ]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST save search query
app.post("/api/search-history", async (req, res) => {
  const { query, results_count } = req.body;
  if (!query || !query.trim()) return res.json({ ok: true });
  try {
    const result = await pool.query(
      `INSERT INTO search_history (query, results_count) VALUES ($1, $2) RETURNING *`,
      [query.trim().toLowerCase(), results_count ?? 0]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET search history
app.get("/api/search-history", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM search_history ORDER BY searched_at DESC LIMIT 50"
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = 3001;
app.listen(PORT, () =>
  console.log(`Foodify API running at http://localhost:${PORT}`)
);
