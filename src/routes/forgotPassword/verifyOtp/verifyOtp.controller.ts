import type { Request, Response } from "express";
import { supabase } from "../../../services/supabase.ts";
import constants from "../../../constants/constants.ts";

async function verifyOtp(req: Request, res: Response) {
    const { email, otp } = req.body;
    if (!email || !otp) {
        return res.status(400).json({ error: "Email and OTP are required" });
    }
    // Verify OTP
    const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: otp,
        type: "recovery"
    });

    if (error) {
        return res.status(400).json({ error: error.message });
    }
    if (!data?.session?.access_token) {
        return res.status(400).json({ error: "Invalid OTP" });
    }
    console.log("session time-----:", data.session.expires_in);
    res.cookie("recovery_token", data.session.access_token, { ...constants.cookieOptions, maxAge: data.session.expires_in * 1000 });
    return res.status(200).json({ message: "OTP verified successfully" });
}

export { verifyOtp };