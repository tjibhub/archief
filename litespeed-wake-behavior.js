// Browsertrix custom behavior: wakes up scripts that LiteSpeed Cache "Delay JS"
// holds back until the first user interaction, so the crawler records them.
class LiteSpeedWake {
  static id = "LiteSpeedWake";

  static isMatch() {
    // Always run: the check must not depend on the DOM state at match time.
    return true;
  }

  static init() {
    return {};
  }

  async *run(ctx) {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    // Delayed script URLs: from the live DOM, and from the original HTML as a backup
    // (LiteSpeed may already have swapped the script nodes out).
    const re = /data-src="([^"]+\.js[^"]*)"/g;
    const urlSet = new Set(
      [...document.documentElement.outerHTML.matchAll(re)].map((m) => m[1])
    );
    try {
      const res = await fetch(location.href, { credentials: "omit" });
      const text = await res.text();
      for (const m of text.matchAll(re)) urlSet.add(m[1]);
    } catch (e) {
      // ignore
    }
    const urls = [...urlSet].map((u) => new URL(u, location.href).href);
    yield ctx.Lib.getState(ctx, "LiteSpeedWake: found " + urls.length + " delayed scripts");

    yield ctx.Lib.getState(ctx, "LiteSpeedWake: simulating user interaction");

    // Simulate the interactions LiteSpeed listens for.
    for (const target of [window, document]) {
      for (const type of ["mouseover", "mousemove", "mousedown", "mouseup"]) {
        target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 50, clientY: 50 }));
      }
      target.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY: 100 }));
      target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Shift" }));
      for (const type of ["touchstart", "touchmove", "touchend"]) {
        target.dispatchEvent(new Event(type, { bubbles: true }));
      }
      target.dispatchEvent(new Event("scroll", { bubbles: true }));
    }
    await sleep(3000);

    // Fallback: request the delayed scripts directly so they end up in the WARC.
    for (const url of urls) {
      let result;
      try {
        const res = await fetch(url, { credentials: "omit" });
        await res.arrayBuffer();
        result = String(res.status);
      } catch (e) {
        result = "error " + e;
      }
      yield ctx.Lib.getState(ctx, "LiteSpeedWake: fetched " + url + " -> " + result);
    }

    // Scroll through the page so scroll-triggered animations and images run.
    const height = () => Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
    let y = 0;
    while (y < height()) {
      window.scrollTo(0, y);
      window.dispatchEvent(new Event("scroll"));
      y += Math.round(window.innerHeight * 0.8) || 600;
      await sleep(300);
      yield ctx.Lib.getState(ctx, "LiteSpeedWake: scrolling");
    }
    window.scrollTo(0, 0);
    await sleep(2000);
    yield ctx.Lib.getState(ctx, "LiteSpeedWake: done");
  }
}
