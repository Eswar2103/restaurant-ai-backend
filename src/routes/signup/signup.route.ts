import express from "express";
import { signup } from "./signup.controller.ts";

const signupRoute = express.Router();

signupRoute.post("/", signup);

export { signupRoute };
