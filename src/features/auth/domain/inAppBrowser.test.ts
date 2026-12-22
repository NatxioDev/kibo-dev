import { describe, expect, it } from "vitest";
import {
  androidChromeIntentUrl,
  cleanShareUrl,
  detectInAppBrowser,
  inAppBrowserName,
} from "@/features/auth/domain/inAppBrowser";

const UA = {
  instagramIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone15,2; iOS 18_1; es_BO; es; scale=3.00; 1179x2556; 657467898)",
  instagramAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36 Instagram 357.0.0.42.92 Android (34/14; 450dpi; 1080x2131; samsung; SM-A546E; a54x; s5e8835; es_US; 657654321)",
  facebookIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.40.98;FBBV/600000000;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.5;FBSS/3;FBLC/es_LA;FBOP/5]",
  facebookAndroid:
    "Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230901.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/447.0.0.32.106;]",
  messengerIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 LightSpeed [FBAN/MessengerForiOS;FBAV/460.0.0.45.108;FBBV/600000000;FBDV/iPhone14,5]",
  tiktokIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_34.1.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/es Region/BO",
  threadsIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Barcelona 340.0.0.22.109 (iPhone14,5; iOS 17_5; es_BO; es; scale=3.00)",
  androidWebView:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36",
  safariIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  chromeIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  desktopChrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

describe("detectInAppBrowser", () => {
  it.each([
    ["instagramIos", "instagram", "ios"],
    ["instagramAndroid", "instagram", "android"],
    ["facebookIos", "facebook", "ios"],
    ["facebookAndroid", "facebook", "android"],
    ["messengerIos", "messenger", "ios"],
    ["tiktokIos", "tiktok", "ios"],
    ["threadsIos", "threads", "ios"],
    ["androidWebView", "other", "android"],
  ] as const)("reconoce %s", (key, app, os) => {
    expect(detectInAppBrowser(UA[key])).toEqual({ app, os });
  });

  it.each(["safariIos", "chromeIos", "chromeAndroid", "desktopChrome"] as const)(
    "no marca %s",
    (key) => {
      expect(detectInAppBrowser(UA[key])).toBeNull();
    },
  );

  it("sin user agent no detecta nada", () => {
    expect(detectInAppBrowser(null)).toBeNull();
    expect(detectInAppBrowser("")).toBeNull();
  });
});

describe("inAppBrowserName", () => {
  it("da el nombre de la app o null si no la conocemos", () => {
    expect(inAppBrowserName("instagram")).toBe("Instagram");
    expect(inAppBrowserName("other")).toBeNull();
  });
});

describe("cleanShareUrl", () => {
  it("quita fbclid e igsh pero deja next y utm", () => {
    expect(
      cleanShareUrl(
        "https://usekibo.app/login?next=%2F&utm_source=ig&fbclid=abc&igsh=xyz",
      ),
    ).toBe("https://usekibo.app/login?next=%2F&utm_source=ig");
  });
});

describe("androidChromeIntentUrl", () => {
  it("arma un intent a Chrome con la misma página de respaldo", () => {
    const href = "https://usekibo.app/login?next=%2Fsettings";
    expect(androidChromeIntentUrl(href)).toBe(
      "intent://usekibo.app/login?next=%2Fsettings#Intent;scheme=https;package=com.android.chrome;" +
        `S.browser_fallback_url=${encodeURIComponent(href)};end`,
    );
  });
});
