import cors from "cors";
import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { timingSafeEqual } from "node:crypto";
import * as dbDecorator from "./dal/dbDecorator";
import * as mackerel from "./service/mackerelServie";
import * as track from "./service/trackingService";
import { LogLevel, StatusCode } from "./util/enums";
import { log } from "./util/logger";
import {
    WelcomeResponse,
    GetPricesResponse,
    GetPricesLastDayResponse,
    RetrieveAndSavePriceResponse,
    DonateResponse,
} from "./models/Response";

const port = process.env.API_PORT ?? 4000;
const app = express();

const MAX_LATEST_PRICES = 1000;
const MAX_DAYS = 3650;
const INTERNAL_ERROR_MESSAGE = "Internal server error";

const defaultCorsOrigins = [
    "https://goldpricetracking.web.app",
    "https://goldpricetracking.firebaseapp.com",
];
const corsOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(",").map((origin) => origin.trim())
    : defaultCorsOrigins;

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: corsOrigins }));
app.use(express.json({ limit: "10kb" }));
app.use(
    rateLimit({
        windowMs: 60 * 1000,
        limit: Number(process.env.RATE_LIMIT_PER_MINUTE ?? 60),
        standardHeaders: "draft-7",
        legacyHeaders: false,
    })
);

/** Parses a query value as an integer in [min, max]; returns null if invalid. */
function parseBoundedInt(value: unknown, min: number, max: number): number | null {
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        return null;
    }

    const parsed = Number(value);

    return parsed >= min && parsed <= max ? parsed : null;
}

function isAuthorizedAdmin(req: Request): boolean {
    const expected = process.env.ADMIN_API_KEY;
    const provided = req.get("x-api-key");

    if (!expected || !provided) {
        return false;
    }

    const a = Buffer.from(provided);
    const b = Buffer.from(expected);

    return a.length === b.length && timingSafeEqual(a, b);
}

app.get("/", (_, res) => {
    const response: WelcomeResponse = {
        message: "Hello, welcome to GoldpriceTracking.",
    };
    res.status(StatusCode.okay).json(response);
});

app.get("/prices", async (req, res) => {
    const numOfLatestPrice = parseBoundedInt(req.query?.number, 1, MAX_LATEST_PRICES);
    if (numOfLatestPrice === null) {
        const response: GetPricesResponse = {
            error: {
                message: `number must be an integer between 1 and ${MAX_LATEST_PRICES}`,
            },
        };

        return res.status(StatusCode.badRequest).json(response);
    }

    try {
        const data = await dbDecorator.getLatestPrices(numOfLatestPrice);
        const response: GetPricesResponse = { prices: data };

        return res.status(StatusCode.okay).json(response);
    } catch {
        const response: GetPricesResponse = {
            error: { message: INTERNAL_ERROR_MESSAGE },
        };
        return res.status(StatusCode.InternalServerError).json(response);
    }
});

app.post("/retrieveAndSavePrice", async (req, res) => {
    if (!isAuthorizedAdmin(req)) {
        const response: RetrieveAndSavePriceResponse = {
            isSuccess: false,
            error: { message: "Unauthorized" },
        };
        return res.status(StatusCode.Unauthorized).json(response);
    }

    try {
        await track.retrieveAndSavePrice();

        const response: RetrieveAndSavePriceResponse = {
            isSuccess: true,
        };

        return res.status(StatusCode.okay).json(response);
    } catch {
        const response: RetrieveAndSavePriceResponse = {
            isSuccess: false,
            error: { message: INTERNAL_ERROR_MESSAGE },
        };
        return res.status(StatusCode.InternalServerError).json(response);
    }
});

app.get("/priceslastday", async (req, res) => {
    const days = parseBoundedInt(req.query?.days, 0, MAX_DAYS);
    if (days === null) {
        const response: GetPricesLastDayResponse = {
            error: {
                message: `days must be an integer between 0 and ${MAX_DAYS}`,
            },
        };
        return res.status(StatusCode.badRequest).json(response);
    }

    try {
        const data = await dbDecorator.getPricesLastByDay(days);
        const response: GetPricesLastDayResponse = { prices: data };

        return res.status(StatusCode.okay).json(response);
    } catch {
        const response: GetPricesLastDayResponse = {
            error: { message: INTERNAL_ERROR_MESSAGE },
        };
        return res.status(StatusCode.InternalServerError).json(response);
    }
});

app.post("/donate", async (_, res) => {
    const response: DonateResponse = {
        error: {
            message: "Not supported",
        },
    };
    res.status(StatusCode.NotSupport).json(response);
});

// Last-resort handler so unexpected errors never leak stack traces.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    log("Unhandled request error", LogLevel.error, err instanceof Error ? err : null);
    res.status(StatusCode.InternalServerError).json({ error: { message: INTERNAL_ERROR_MESSAGE } });
});

process.on("unhandledRejection", (reason) => {
    log("Unhandled promise rejection", LogLevel.error, reason instanceof Error ? reason : null);
});

app.listen(port, () => {
    console.log("listen to port " + port);
});

track.start();
mackerel.intervalDoHealthCheck();
