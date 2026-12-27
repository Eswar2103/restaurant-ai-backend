import express from "express";
import { signup } from "./signup.controller.ts";
import { login, loginWithToken } from "./login.controller.ts";

const signupRoute = express.Router();
const loginRouter = express.Router();
const loginWithTokenRouter = express.Router();

signupRoute.post("/", signup);
loginRouter.post("/", login);
loginWithTokenRouter.post("/", loginWithToken);

export { signupRoute, loginRouter, loginWithTokenRouter };
