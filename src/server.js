import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { initDb } from "./db.js";
import { errorHandler, notFound } from "./middleware/error.js";
import authRoutes from "./routes/auth.routes.js";
import menuRoutes from "./routes/menu.routes.js";
import orderRoutes from "./routes/orders.routes.js";
import kitchenRoutes from "./routes/kitchen.routes.js";
import invoiceRoutes from "./routes/invoices.routes.js";
import inventoryRoutes from "./routes/inventory.routes.js";
import staffRoutes from "./routes/staff.routes.js";
import reportRoutes from "./routes/reports.routes.js";
import customerAuthRoutes from "./routes/customer-auth.routes.js";
import publicRoutes from "./routes/public.routes.js";
import reservationRoutes from "./routes/reservations.routes.js";
import reviewRoutes from "./routes/reviews.routes.js";

const PORT = process.env.PORT || 4000;
const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.NODE_ENV === "production"
      ? ["https://your-frontend.vercel.app"]
      : (process.env.CORS_ORIGIN || "*").split(","),
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.get("/health", (_req, res) =>
  res.json({ ok: true, service: "restaurant-api", ts: Date.now() }),
);

// Public (no auth) — for customer-facing app
app.use("/api/public", publicRoutes);
app.use("/api/customer-auth", customerAuthRoutes);
app.use("/api/reservations", reservationRoutes);
app.use("/api/reviews", reviewRoutes);

// Admin / staff routes (JWT)
app.use("/api/auth", authRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/kitchen", kitchenRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/reports", reportRoutes);

app.use(notFound);
app.use(errorHandler);

initDb();
app.listen(PORT, () => {
  console.log(`\n  Restaurant API ready → http://localhost:${PORT}\n`);
});
