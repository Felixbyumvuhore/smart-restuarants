import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "../db.js";
import { signToken, requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

router.post(
  "/login",
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = db
      .prepare("SELECT * FROM users WHERE LOWER(email)=LOWER(?)")
      .get(email);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      const err = new Error("Invalid email or password");
      err.status = 401;
      throw err;
    }
    const token = signToken(
      { id: user.id, email: user.email, role: user.role },
      "staff",
    );
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatar: user.avatar,
      },
    });
  }),
);

router.get("/me", requireAuth, (req, res) => {
  const user = db
    .prepare("SELECT id,email,name,role,avatar FROM users WHERE id=?")
    .get(req.user.sub);
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
});

export default router;
