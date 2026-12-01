import express from "express";
import { signup } from "./signup.controller.ts";
import { login } from "./login.controller.ts";

const signupRoute = express.Router();
const loginRouter = express.Router();

signupRoute.post("/", signup);
loginRouter.post("/", login);

export { signupRoute, loginRouter };

