const express = require("express");
const db = require("../config/db");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

// Add to cart
router.post("/add", authenticate, (req, res) => {
  const { product_id, quantity } = req.body;
  const user_id = req.user.id;

  // Check if cart exists for user, create if not
  db.query(
    "SELECT id FROM carts WHERE user_id = ?",
    [user_id],
    (err, results) => {
      if (err) return res.status(500).json({ message: "Error checking cart" });

      let cart_id;
      if (results.length === 0) {
        db.query(
          "INSERT INTO carts (user_id) VALUES (?)",
          [user_id],
          (err, insertResults) => {
            if (err)
              return res.status(500).json({ message: "Error creating cart" });
            cart_id = insertResults.insertId;
            addItem(cart_id);
          }
        );
      } else {
        cart_id = results[0].id;
        addItem(cart_id);
      }

      function addItem(cart_id) {
        // Check if item already in cart
        db.query(
          "SELECT * FROM cart_items WHERE cart_id = ? AND product_id = ?",
          [cart_id, product_id],
          (err, itemResults) => {
            if (err)
              return res
                .status(500)
                .json({ message: "Error checking cart item" });

            if (itemResults.length > 0) {
              // Update quantity
              db.query(
                "UPDATE cart_items SET quantity = quantity + ? WHERE id = ?",
                [quantity || 1, itemResults[0].id],
                (err) => {
                  if (err)
                    return res
                      .status(500)
                      .json({ message: "Error updating cart item" });
                  res.json({ message: "Cart updated" });
                }
              );
            } else {
              // Add new item
              db.query(
                "INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)",
                [cart_id, product_id, quantity || 1],
                (err) => {
                  if (err)
                    return res
                      .status(500)
                      .json({ message: "Error adding to cart" });
                  res.json({ message: "Added to cart" });
                }
              );
            }
          }
        );
      }
    }
  );
});

// View cart
router.get("/", authenticate, (req, res) => {
  const user_id = req.user.id;
  db.query(
    "SELECT p.id, p.name, p.price, ci.quantity FROM cart_items ci JOIN carts c ON ci.cart_id = c.id JOIN products p ON ci.product_id = p.id WHERE c.user_id = ?",
    [user_id],
    (err, results) => {
      if (err) return res.status(500).json({ message: "Error fetching cart" });
      res.json(results);
    }
  );
});

module.exports = router;
