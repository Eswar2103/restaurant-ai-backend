import type { Request, Response } from "express";

async function forgotPassword(req: Request, res: Response) {
  const { newPassword } = req.body;
}

export { forgotPassword };
