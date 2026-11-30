import { UserClientRequest } from "../../types/request.types.ts";
import type { Response } from "express";

async function changePassword(req: UserClientRequest, res: Response) {
  const { password, newPassword } = req.body;

  if (!req.supabase) {
    return res.status(500).json({ success: false, error: "Supabase client not found" });
  }

  const { data, error } = await req.supabase.auth.updateUser({
    password: newPassword,
    current_password: password,
  });
  if (error) {
    return res.status(400).json({ success: false, error: error.message });
  }
  return res.status(200).json({ message: "Password changed successfully" });
}

export { changePassword };
