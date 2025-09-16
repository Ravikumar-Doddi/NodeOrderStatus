const express = require("express");
const db = require("../config/db");
const { authenticate, isAdmin } = require("../middleware/auth");

const router = express.Router();

// Place order from cart
router.post("/place", authenticate, (req, res) => {
  const user_id = req.user.id;

  // Get cart
  db.query(
    "SELECT id FROM carts WHERE user_id = ?",
    [user_id],
    (err, cartResults) => {
      if (err || cartResults.length === 0)
        return res.status(404).json({ message: "Cart not found" });

      const cart_id = cartResults[0].id;

      // Get cart items
      db.query(
        "SELECT ci.product_id, ci.quantity, p.price FROM cart_items ci JOIN products p ON ci.product_id = p.id WHERE ci.cart_id = ?",
        [cart_id],
        (err, items) => {
          if (err || items.length === 0)
            return res.status(400).json({ message: "Cart is empty" });

          // Calculate total
          let total_amount = 0;
          items.forEach((item) => {
            total_amount += item.price * item.quantity;
          });

          // Create order
          db.query(
            "INSERT INTO orders (user_id, total_amount) VALUES (?, ?)",
            [user_id, total_amount],
            (err, orderResults) => {
              if (err)
                return res
                  .status(500)
                  .json({ message: "Error creating order" });

              const order_id = orderResults.insertId;

              // Add order items
              const orderItemsQueries = items.map((item) => {
                return new Promise((resolve, reject) => {
                  db.query(
                    "INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (?, ?, ?, ?)",
                    [order_id, item.product_id, item.quantity, item.price],
                    (err) => {
                      if (err) reject(err);
                      resolve();
                    }
                  );
                });
              });

              Promise.all(orderItemsQueries)
                .then(() => {
                  // Clear cart
                  db.query(
                    "DELETE FROM cart_items WHERE cart_id = ?",
                    [cart_id],
                    (err) => {
                      if (err)
                        return res
                          .status(500)
                          .json({ message: "Error clearing cart" });
                      res.json({ message: "Order placed", order_id });
                    }
                  );
                })
                .catch((err) =>
                  res.status(500).json({ message: "Error adding order items" })
                );
            }
          );
        }
      );
    }
  );
});

// View user orders
router.get("/", authenticate, (req, res) => {
  const user_id = req.user.id;
  db.query(
    "SELECT o.id, o.total_amount, o.status, o.created_at, oi.product_id, oi.quantity, p.name, p.price FROM orders o JOIN order_items oi ON o.id = oi.order_id JOIN products p ON oi.product_id = p.id WHERE o.user_id = ?",
    [user_id],
    (err, results) => {
      if (err)
        return res.status(500).json({ message: "Error fetching orders" });

      // Group by order_id
      const orders = results.reduce((acc, item) => {
        if (!acc[item.id]) {
          acc[item.id] = {
            id: item.id,
            total_amount: item.total_amount,
            status: item.status,
            created_at: item.created_at,
            items: [],
          };
        }
        acc[item.id].items.push({
          product_id: item.product_id,
          name: item.name,
          quantity: item.quantity,
          price: item.price,
        });
        return acc;
      }, {});

      res.json(Object.values(orders));
    }
  );
});

// Admin: View all orders
router.get("/all", authenticate, isAdmin, (req, res) => {
  db.query(
    "SELECT o.id, o.user_id, o.total_amount, o.status, o.created_at, u.name as user_name FROM orders o JOIN users u ON o.user_id = u.id",
    (err, results) => {
      if (err)
        return res.status(500).json({ message: "Error fetching all orders" });
      res.json(results);
    }
  );
});

// Admin: Update order status
router.put("/:id/status", authenticate, isAdmin, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const validStatuses = [
    "pending",
    "completed",
    "packaging",
    "out_for_delivery",
    "delivered",
  ];

  if (!validStatuses.includes(status))
    return res.status(400).json({ message: "Invalid status" });

  db.query(
    "UPDATE orders SET status = ? WHERE id = ?",
    [status, id],
    (err, results) => {
      if (err || results.affectedRows === 0)
        return res.status(500).json({ message: "Error updating status" });
      res.json({ message: "Status updated" });
    }
  );
});

module.exports = router;
