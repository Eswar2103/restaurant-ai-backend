import express from "express";
import { changePassword, resetPassword, sendOtp, verifyOtp } from "./password.controller.ts";

const changePasswordRouter = express.Router();
const forgotPasswordRouter = express.Router();


changePasswordRouter.post("/", changePassword);


forgotPasswordRouter.post("/sendOtp", sendOtp);
forgotPasswordRouter.post("/verifyOtp", verifyOtp);
forgotPasswordRouter.post("/resetPassword", resetPassword);

export { forgotPasswordRouter, changePasswordRouter };
