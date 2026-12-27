import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import {
  signupRoute,
  loginRouter,
  loginWithTokenRouter,
} from "./modules/auth/auth.routes.ts";
import {
  forgotPasswordRouter,
  changePasswordRouter,
} from "./modules/password/password.routes.ts";
import {
  changePasswordMiddleware,
  loginMiddleware,
  signUpMiddleware,
} from "./middlewares/auth.middleware.ts";
import {
  userClient,
  authenticate,
} from "./middlewares/userClient.middleware.ts";

const app = express();
const allowedOrigins = (
  process.env.CORS_ORIGIN ||
  "http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000,http://127.0.0.1:5173,https://ordersage.space"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      if (process.env.NODE_ENV !== "production") {
        callback(null, true);
        return;
      }

      callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(
  express.json({
    limit: "100kb",
  }),
);

app.get("/healthz", (req, res) => {
  res.status(200).send("ok");
});
app.use("/auth/me", authenticate, loginWithTokenRouter);
app.use("/signup", signUpMiddleware, signupRoute);
app.use("/login", loginMiddleware, loginRouter);
app.use("/forgotPassword", forgotPasswordRouter);
app.use(
  "/changePassword",
  authenticate,
  userClient,
  changePasswordMiddleware,
  changePasswordRouter,
);

export default app;
