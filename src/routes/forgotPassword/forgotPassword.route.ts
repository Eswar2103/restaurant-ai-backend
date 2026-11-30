import express from "express";
import { forgotPassword } from "./forgotPassword.controller.ts";

const forgotPasswordRouter = express.Router();

forgotPasswordRouter.post("/", forgotPassword);

export { forgotPasswordRouter };
