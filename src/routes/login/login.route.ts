import express from "express";
import { login } from "./login.controller.ts";

const loginRouter = express.Router();

loginRouter.post("/", login);

export { loginRouter };
