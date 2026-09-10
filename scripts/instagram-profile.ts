import { chromium, type Page } from "playwright";

// const USERNAME = "beingsalmankhan";
// const USERNAME = "niteshh.dk";
const USERNAME = "alifiya.clode";

type MediaItem = {
    id: string;
    type: "post" | "reel";
    url: string;
    shortcode: string;
    thumbnail: string | null;
    alt: string | null;
};

type InstagramProfile = {
    status: "ok" | "private" | "not_found" | "error";

    username: string | null;
    profileUrl: string;

    displayName: string | null;
    bio: string | null;
    profilePicture: string | null;

    followers: number | null;
    following: number | null;

    verified: boolean;

    category: string | null;
    accountType: "professional" | "personal" | "unknown";

    totalMediaFound: number;

    posts: MediaItem[];
    reels: MediaItem[];
};

function cleanText(value: string | null | undefined): string | null {
    if (!value) return null;

    const cleaned = value
        .replace(/\s+/g, " ")
        .trim();

    return cleaned || null;
}

function parseCount(value: string | null): number | null {
    if (!value) return null;

    const normalized = value
        .trim()
        .replace(/,/g, "")
        .toUpperCase();

    const match = normalized.match(/^([\d.]+)\s*([KMB])?$/);

    if (!match) {
        const direct = Number(normalized.replace(/[^\d]/g, ""));
        return Number.isFinite(direct) ? direct : null;
    }

    const number = Number(match[1]);
    const suffix = match[2];

    if (!Number.isFinite(number)) return null;

    if (suffix === "K") return Math.round(number * 1_000);
    if (suffix === "M") return Math.round(number * 1_000_000);
    if (suffix === "B") return Math.round(number * 1_000_000_000);

    return Math.round(number);
}

function extractShortcode(href: string): string | null {
    const match = href.match(/\/(?:p|reel)\/([^/?#]+)/);

    return match?.[1] ?? null;
}

function normalizeUrl(href: string): string {
    if (href.startsWith("http")) {
        return href;
    }

    return new URL(href, "https://www.instagram.com").href;
}

async function getStat(page: Page, type: "followers" | "following") {
    const locator = page.locator("a").filter({
        hasText: new RegExp(`\\b${type}\\b`, "i"),
    });

    const count = await locator
        .first()
        .locator("span")
        .first()
        .getAttribute("title")
        .catch(() => null);

    if (count) {
        return parseCount(count);
    }

    const text = await locator
        .first()
        .innerText()
        .catch(() => "");

    const match = text.match(
        /([\d,.]+(?:\s*[KMB])?)\s+followers/i,
    );

    if (type === "followers" && match) {
        return parseCount(match[1]);
    }

    const followingMatch = text.match(
        /([\d,.]+(?:\s*[KMB])?)\s+following/i,
    );

    if (type === "following" && followingMatch) {
        return parseCount(followingMatch[1]);
    }

    return null;
}

async function detectPageStatus(page: Page) {
    const bodyText = await page.locator("body").innerText();

    const normalized = bodyText.replace(/\s+/g, " ").trim();

    // 1. PROFILE NOT FOUND
    if (
        /Profile isn't available/i.test(normalized) &&
        /link may be broken|profile may have been removed/i.test(normalized)
    ) {
        return "not_found" as const;
    }

    // 2. PRIVATE PROFILE
    if (/This profile is private/i.test(normalized)) {
        return "private" as const;
    }

    return "ok" as const;
}

async function extractMedia(
    page: Page,
    username: string,
): Promise<MediaItem[]> {
    const result = new Map<string, MediaItem>();

    const links = page.locator(
        `a[href*="/${username}/p/"], a[href*="/${username}/reel/"]`,
    );

    const count = await links.count();

    for (let i = 0; i < count; i++) {
        const link = links.nth(i);

        const href = await link.getAttribute("href");

        if (!href) continue;

        const shortcode = extractShortcode(href);

        if (!shortcode) continue;

        const type = href.includes("/reel/")
            ? "reel"
            : "post";

        const url = normalizeUrl(href);

        if (result.has(shortcode)) continue;

        const image = link.locator("img").first();

        const thumbnail = await image
            .getAttribute("src")
            .catch(() => null);

        const alt = await image
            .getAttribute("alt")
            .catch(() => null);

        result.set(shortcode, {
            id: shortcode,
            type,
            url,
            shortcode,
            thumbnail,
            alt,
        });
    }

    return [...result.values()];
}

async function scrollAndCollectMedia(
    page: Page,
    username: string,
) {
    const allMedia = new Map<string, MediaItem>();

    let previousCount = 0;
    let stableRounds = 0;

    // Safety limit.
    // Increase if you really want to crawl more.
    const MAX_SCROLLS = 80;

    for (let i = 0; i < MAX_SCROLLS; i++) {
        const currentMedia = await extractMedia(page, username);

        for (const item of currentMedia) {
            allMedia.set(item.id, item);
        }

        console.log(
            `Scroll ${i + 1}/${MAX_SCROLLS} → ${allMedia.size} media found`,
        );

        if (allMedia.size === previousCount) {
            stableRounds++;
        } else {
            stableRounds = 0;
        }

        previousCount = allMedia.size;

        // No new posts after several scrolls.
        if (stableRounds >= 4) {
            break;
        }

        await page.evaluate(() => {
            window.scrollBy({
                top: window.innerHeight * 2,
                behavior: "instant",
            });
        });

        await page.waitForTimeout(1500);
    }

    return [...allMedia.values()];
}

async function main() {
    const profileUrl =
        `https://www.instagram.com/${USERNAME}/`;

    console.log("================================");
    console.log("Instagram Profile Fetcher");
    console.log("================================");
    console.log(`Username: ${USERNAME}`);
    console.log(`URL:      ${profileUrl}`);
    console.log("");

    const browser = await chromium.launch({
        headless: true,
    });

    const context = await browser.newContext({
        viewport: {
            width: 1440,
            height: 1000,
        },

        locale: "en-US",

        userAgent:
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 " +
            "(KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36",
    });

    const page = await context.newPage();

    try {
        console.log("Opening Instagram...");

        await page.goto(profileUrl, {
            waitUntil: "domcontentloaded",
            timeout: 45_000,
        });

        // Give Instagram's client-side rendering time.
        await page.waitForTimeout(4_000);

        console.log("Page loaded.");
        console.log("");

        // ------------------------------------------------
        // CONDITION 1 + 2
        // ------------------------------------------------

        const status = await detectPageStatus(page);

        if (status === "not_found") {
            console.log("❌ USER NOT FOUND");
            console.log("");
            console.log(JSON.stringify({
                status: "not_found",
                username: USERNAME,
                profileUrl,
            }, null, 2));

            return;
        }

        if (status === "private") {
            console.log("🔒 PRIVATE PROFILE");
            console.log("");

            const profilePicture = await page
                .locator('img[alt*="profile picture" i]')
                .first()
                .getAttribute("src")
                .catch(() => null);

            const followers = await getStat(page, "followers");
            const following = await getStat(page, "following");

            const h1 = page.locator("h1, h2").filter({
                hasText: USERNAME,
            }).first();

            const displayedUsername = cleanText(
                await h1.innerText().catch(() => USERNAME),
            );

            const privateResult: InstagramProfile = {
                status: "private",

                username: displayedUsername ?? USERNAME,
                profileUrl,

                displayName: null,
                bio: null,
                profilePicture,

                followers,
                following,

                verified: false,

                category: null,
                accountType: "unknown",

                totalMediaFound: 0,

                posts: [],
                reels: [],
            };

            console.log(JSON.stringify(privateResult, null, 2));

            return;
        }

        // ------------------------------------------------
        // PUBLIC / VALID PROFILE
        // ------------------------------------------------

        console.log("✅ PROFILE EXISTS");
        console.log("");

        // Username
        const usernameElement = page
            .locator("h1, h2")
            .filter({
                hasText: USERNAME,
            })
            .first();

        const username = cleanText(
            await usernameElement.innerText().catch(() => USERNAME),
        ) ?? USERNAME;

        // Profile picture
        const profilePicture = await page
            .locator('img[alt*="profile picture" i]')
            .first()
            .getAttribute("src")
            .catch(() => null);

        // Followers
        const followers = await getStat(page, "followers");

        // Following
        const following = await getStat(page, "following");

        // Verified
        const verified =
            (await page
                .locator('svg[aria-label="Verified" i]')
                .count()) > 0;

        // ------------------------------------------------
        // Profile text
        // ------------------------------------------------

        const header = page.locator("header").first();

        const headerText = cleanText(
            await header.innerText().catch(() => ""),
        );

        // Try to get text around username.
        // Instagram changes markup, so we intentionally
        // don't depend on generated CSS classes.
        const allHeaderText = headerText
            ?.split("\n")
            .map((x) => x.trim())
            .filter(Boolean) ?? [];

        // Remove username / stats / obvious UI text.
        const ignored = new Set([
            USERNAME.toLowerCase(),
            "followers",
            "following",
            "posts",
            "reels",
            "tagged",
        ]);

        const possibleText = allHeaderText.filter(
            (text) =>
                !ignored.has(text.toLowerCase()) &&
                !/^\d[\d,.]*[KMB]?$/.test(text) &&
                !/^(follow|following|message|edit profile)$/i.test(text),
        );

        // ------------------------------------------------
        // Category / bio
        // ------------------------------------------------

        let category: string | null = null;

        const categoryCandidates = [
            "Artist",
            "Musician",
            "Actor",
            "Public Figure",
            "Digital Creator",
            "Content Creator",
            "Entrepreneur",
            "Blogger",
            "Video Creator",
            "Personal Blog",
        ];

        for (const candidate of categoryCandidates) {
            if (
                allHeaderText.some((text) =>
                    text.toLowerCase().includes(candidate.toLowerCase()),
                )
            ) {
                category = candidate;
                break;
            }
        }

        // Heuristic:
        // If Instagram exposes a profile category,
        // treat it as professional/creator.
        const accountType =
            category !== null
                ? "professional"
                : "unknown";

        // Try to find display name.
        let displayName: string | null = null;

        for (const text of possibleText) {
            if (
                text !== USERNAME &&
                text.length > 1 &&
                text.length < 100 &&
                !text.includes("•")
            ) {
                displayName = text;
                break;
            }
        }

        // ------------------------------------------------
        // Media
        // ------------------------------------------------

        console.log("Collecting posts/reels...");
        console.log("");

        const media = await scrollAndCollectMedia(
            page,
            USERNAME,
        );

        const posts = media.filter(
            (item) => item.type === "post",
        );

        const reels = media.filter(
            (item) => item.type === "reel",
        );

        const result: InstagramProfile = {
            status: "ok",

            username,
            profileUrl,

            displayName,
            bio: null,
            profilePicture,

            followers,
            following,

            verified,

            category,
            accountType,

            totalMediaFound: media.length,

            posts,
            reels,
        };

        console.log("");
        console.log("================================");
        console.log("RESULT");
        console.log("================================");

        console.log(
            JSON.stringify(result, null, 2),
        );

        // Also save machine-readable JSON.
        const fs = await import("node:fs/promises");

        await fs.writeFile(
            `scripts/${USERNAME}-profile.json`,
            JSON.stringify(result, null, 2),
            "utf8",
        );

        console.log("");
        console.log(
            `Saved: scripts/${USERNAME}-profile.json`,
        );
    } catch (error) {
        console.error("");
        console.error("❌ ERROR");

        console.error(
            error instanceof Error
                ? error.message
                : error,
        );

        process.exitCode = 1;
    } finally {
        await browser.close();
    }
}

main();