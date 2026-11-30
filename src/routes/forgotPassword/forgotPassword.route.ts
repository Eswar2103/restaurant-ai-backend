import express from "express";
import { sendOtp } from "./sendOtp/sendOtp.controller.ts";
import { verifyOtp } from "./verifyOtp/verifyOtp.controller.ts";
import { resetPassword } from "./resetPassword/resetPassword.controller.ts";

const forgotPasswordRouter = express.Router();

forgotPasswordRouter.post("/sendOtp", sendOtp);
forgotPasswordRouter.post("/verifyOtp", verifyOtp);
forgotPasswordRouter.post("/resetPassword", resetPassword);

export { forgotPasswordRouter };
