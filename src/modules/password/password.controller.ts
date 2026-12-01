import { UserClientRequest } from "../../types/request.types.ts";
import type { Request, Response } from "express";
import constants from "../../constants/constants.ts";
import { supabase } from "../../services/supabase.ts";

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

export { resetPassword, changePassword, sendOtp, verifyOtp };
