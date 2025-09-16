const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const dotenv = require("dotenv");

dotenv.config();

const router = express.Router();

// Register
router.post("/register", (req, res) => {
  const { name, email, password, role } = req.body;
  bcrypt.hash(String(password), 10, (err, hashedPassword) => {
    if (err)
      return res.status(500).json({ message: "Error hashing password" + err });

    db.query(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
      [name, email, hashedPassword, role || "user"],
      (err, results) => {
        if (err)
          return res.status(500).json({ message: "Error registering user" });
        res.status(201).json({ message: "User registered" });
      }
    );
  });
});

// Login
router.post("/login", (req, res) => {
  const { email, password } = req.body;
  db.query("SELECT * FROM users WHERE email = ?", [email], (err, results) => {
    if (err || results.length === 0)
      return res.status(404).json({ message: "User not found" });

    const user = results[0];
    bcrypt.compare(password, user.password, (err, isMatch) => {
      if (err || !isMatch)
        return res.status(401).json({ message: "Invalid credentials" });

      const token = jwt.sign(
        { id: user.id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
      );
      res.json({ token });
    });
  });
});

module.exports = router;
