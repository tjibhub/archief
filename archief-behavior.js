// Browsertrix custom behavior (combined):
// 1. clicks away a cookie banner (Dutch/English button labels)
// 2. wakes up scripts that LiteSpeed Cache "Delay JS" holds back until user interaction
// 3. scrolls through the page so scroll-triggered content is loaded
// Browsertrix runs only ONE matching custom behavior per page, so everything lives in one class.
class ArchiefBehavior {
  static id = "ArchiefBehavior";

  static isMatch() {
    return true;
  }

  static init() {
    return {};
  }

  async *run(ctx) {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    // ---- 1. Cookie banner ----
    const labels = [
      "accepteer", "accepteren", "alles accepteren", "alle cookies accepteren",
      "akkoord", "ik ga akkoord", "accept", "accept all", "accept all cookies",
      "allow all", "i agree", "agree",
    ];
    const findButton = () => {
      const candidates = document.querySelectorAll(
        'button, a, input[type="button"], input[type="submit"], [role="button"]'
      );
      for (const el of candidates) {
        const text = (el.innerText || el.value || el.textContent || "").trim().toLowerCase();
        if (labels.includes(text) && el.offsetParent !== null) return el;
      }
      return null;
    };

    yield ctx.Lib.getState(ctx, "ArchiefBehavior: looking for cookie banner");
    for (let i = 0; i < 3; i++) {
      const btn = findButton();
      if (btn) {
        const label = (btn.innerText || btn.value || "").trim();
        btn.click();
        yield ctx.Lib.getState(ctx, "ArchiefBehavior: clicked '" + label + "'");
        await sleep(1000);
        break;
      }
      await sleep(1000);
    }

    // ---- 2. LiteSpeed delayed scripts ----
    const re = /data-src="([^"]+\.js[^"]*)"/g;
    const urlSet = new Set([...document.documentElement.outerHTML.matchAll(re)].map((m) => m[1]));
    try {
      const res = await fetch(location.href, { credentials: "omit" });
      const text = await res.text();
      for (const m of text.matchAll(re)) urlSet.add(m[1]);
    } catch (e) {
      // ignore
    }
    const urls = [...urlSet].map((u) => new URL(u, location.href).href);
    yield ctx.Lib.getState(ctx, "ArchiefBehavior: found " + urls.length + " delayed scripts");

    for (const target of [window, document]) {
      for (const type of ["mouseover", "mousemove", "mousedown", "mouseup"]) {
        target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 50, clientY: 50 }));
      }
      target.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY: 100 }));
      target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Shift" }));
      for (const type of ["touchstart", "touchmove", "touchend", "pointerdown", "pointerup"]) {
        target.dispatchEvent(new Event(type, { bubbles: true }));
      }
      target.dispatchEvent(new Event("scroll", { bubbles: true }));
    }
    await sleep(3000);

    for (const url of urls) {
      let result;
      try {
        const res = await fetch(url, { credentials: "omit" });
        await res.arrayBuffer();
        result = String(res.status);
      } catch (e) {
        result = "error " + e;
      }
      yield ctx.Lib.getState(ctx, "ArchiefBehavior: fetched " + url + " -> " + result);
    }

    // ---- 3. Scroll through the page ----
    const height = () =>
      Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
    let y = 0;
    while (y < height()) {
      window.scrollTo(0, y);
      window.dispatchEvent(new Event("scroll"));
      y += Math.round(window.innerHeight * 0.8) || 600;
      await sleep(300);
      yield ctx.Lib.getState(ctx, "ArchiefBehavior: scrolling");
    }
    window.scrollTo(0, 0);
    await sleep(2000);
    yield ctx.Lib.getState(ctx, "ArchiefBehavior: done");
  }
}
