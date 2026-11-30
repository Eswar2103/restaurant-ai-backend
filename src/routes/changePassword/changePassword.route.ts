import express from "express";
import { changePassword } from "./changePassword.controller.ts";

const changePasswordRouter = express.Router();

changePasswordRouter.post("/", changePassword);

export { changePasswordRouter };
