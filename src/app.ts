import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { supabase } from "./services/supabase.ts";
import { signupRoute } from "./routes/signup/signup.route.ts";
import { loginRouter } from "./routes/login/login.route.ts";
import { forgotPasswordRouter } from "./routes/forgotPassword/forgotPassword.route.ts";
import { changePasswordRouter } from "./routes/changePassword/changePassword.route.ts";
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
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000,http://127.0.0.1:5173,https://ordersage.space")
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
