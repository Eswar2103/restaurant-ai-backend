import type { Request, Response } from "express";
import constants from "../../../constants/constants.ts";

async function resetPassword(req: Request, res: Response) {
    const { newPassword } = req.body;
    const cookie = req.cookies?.recovery_token;
    if (!cookie) {
        return res.status(400).json({ error: "Recovery token is required" });
    }
    if (!newPassword) {
        return res.status(400).json({ error: "New password is required" });
    }
    if (!constants.passwordRegex.test(newPassword)) {
        return res.status(400).json({ error: "Password does not meet complexity requirements" });
    }
    const response = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${cookie}`
        },
        body: JSON.stringify({ password: newPassword })
    });
    if (!response.ok) {
        const errorData = await response.json();
        return res.status(400).json({ error: errorData?.error || "Failed to reset password" });
    }
    return res.status(200).json({ message: "Password reset successfully" });
}

export { resetPassword };