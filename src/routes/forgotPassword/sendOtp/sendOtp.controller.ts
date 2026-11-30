import type { Request, Response } from "express";
import { supabase } from "../../../services/supabase.ts";

async function sendOtp(req: Request, res: Response) {
    const { email } = req.body;
    if (!email) {
        return res.status(400).json({ error: "Email is required" });
    }
    // Send OTP
    const { error } = await supabase.auth.resetPasswordForEmail(email);

    if (error) {
        return res.status(500).json({ error: error.message });
    }
    return res.status(200).json({ message: "OTP sent successfully" });
}

export { sendOtp };