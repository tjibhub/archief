// Browsertrix custom behavior: clicks away common cookie banners (Dutch and English
// button labels) before the page is captured.
class CookieBannerDismiss {
  static id = "CookieBannerDismiss";

  static isMatch() {
    return true;
  }

  static init() {
    return {};
  }

  async *run(ctx) {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    const labels = [
      "accepteer",
      "accepteren",
      "alles accepteren",
      "alle cookies accepteren",
      "akkoord",
      "ik ga akkoord",
      "accept",
      "accept all",
      "accept all cookies",
      "allow all",
      "i agree",
      "agree",
    ];

    const findButton = () => {
      const candidates = document.querySelectorAll(
        'button, a, input[type="button"], input[type="submit"], [role="button"]'
      );
      for (const el of candidates) {
        const text = (el.innerText || el.value || el.textContent || "")
          .trim()
          .toLowerCase();
        if (labels.includes(text) && el.offsetParent !== null) return el;
      }
      return null;
    };

    yield ctx.Lib.getState(ctx, "CookieBannerDismiss: looking for banner");

    // Banners often appear a moment after load, so try for a few seconds.
    for (let i = 0; i < 6; i++) {
      const btn = findButton();
      if (btn) {
        const label = (btn.innerText || btn.value || "").trim();
        btn.click();
        yield ctx.Lib.getState(ctx, "CookieBannerDismiss: clicked '" + label + "'");
        await sleep(1500);
        return;
      }
      await sleep(1000);
    }

    yield ctx.Lib.getState(ctx, "CookieBannerDismiss: no banner found");
  }
}
