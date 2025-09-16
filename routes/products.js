const express = require("express");
const db = require("../config/db");
const { authenticate, isAdmin } = require("../middleware/auth");

const router = express.Router();

// Get all products
router.get("/", (req, res) => {
  db.query("SELECT * FROM products", (err, results) => {
    if (err)
      return res.status(500).json({ message: "Error fetching products" });
    res.json(results);
  });
});

// Add product (admin only)
router.post("/", authenticate, isAdmin, (req, res) => {
  const { name, description, price, stock } = req.body;
  db.query(
    "INSERT INTO products (name, description, price, stock) VALUES (?, ?, ?, ?)",
    [name, description, price, stock],
    (err, results) => {
      if (err) return res.status(500).json({ message: "Error adding product" });
      res.status(201).json({ message: "Product added" });
    }
  );
});

module.exports = router;
