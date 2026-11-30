import { rateLimit } from "express-rate-limit";

const sendOtpEmailDayLimiter = rateLimit({
    windowMs: 12 * 60 * 60 * 1000, // 12 hours
    limit: 3, // limit each IP to 3 requests per windowMs
    keyGenerator: (req) => req.body.email,
    standardHeaders: "draft-8", // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    identifier: "OTP-EMAIL-DAILY",
    message: { error: "Too many OTP requests, please try again later" }
});

const sendOtpEmailMinuteLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    limit: 3, // limit each IP to 3 requests per windowMs
    keyGenerator: (req) => req.body.email,
    standardHeaders: "draft-8", // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    identifier: "OTP-EMAIL-MINUTE",
    message: { error: "Too many OTP requests, please try again later" }
});

const sendOtpIPLimiter = rateLimit({
    windowMs: 1 * 60 * 60 * 1000, // 1 hour
    limit: 21, // limit each IP to 21 requests per windowMs
    standardHeaders: "draft-8", // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    identifier: "OTP-IP-DAILY",
    message: { error: "Too many OTP requests, please try again later" }
});

export { sendOtpEmailDayLimiter, sendOtpEmailMinuteLimiter, sendOtpIPLimiter };