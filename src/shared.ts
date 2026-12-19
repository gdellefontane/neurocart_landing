import "./styles.css";

export const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
export const $$ = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];

declare global {
  interface Window {
    turnstile?: { reset: (container: Element) => void };
  }
}

export const bindWaitlist = (form: HTMLFormElement, body: (data: FormData) => object) =>
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const res = await fetch(`${import.meta.env.VITE_API_URL}/waitlist`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body(data), turnstileToken: data.get("cf-turnstile-response") || undefined }),
    }).catch(() => null);
    if (!res?.ok) window.turnstile?.reset(form.querySelector(".cf-turnstile")!);
    const code = res?.ok ? "" : (await res?.json().catch(() => null))?.code;
    const fieldError = form.querySelector<HTMLElement>(`[data-error="${CSS.escape(code ?? "")}"]`);
    form.querySelectorAll<HTMLElement>("[data-error]").forEach((el) => (el.hidden = el !== fieldError));
    form.querySelectorAll("[aria-describedby]").forEach((el) => el.setAttribute("aria-invalid", String(!!fieldError && el.getAttribute("aria-describedby") === fieldError.id)));
    form.classList.toggle("done", !!res?.ok);
    form.querySelector("[role=status]")!.textContent = res?.ok ? form.dataset.ok! : fieldError ? "" : form.dataset.err!;
  });

export const stage = () => {
  const stacked = matchMedia("(height <= 500px)");
  const [nav, scroller, links, totop] = [$("#nav"), $(".scroller"), $("#links"), $(".totop")];
  const scenes = $$("section.scene");
  const height = () => $(".stage").clientHeight;
  scroller.style.setProperty("--n", String(scenes.length));
  scroller.insertAdjacentHTML("beforeend", scenes.map((_, n) => `<i class="snap" style="top:${n * 100}svh"></i>`).join(""));
  links.insertAdjacentHTML("beforeend", scenes.filter((scene) => scene.dataset.nav).map((scene) => `<a href="#${scene.id}" style="--c:${scene.style.getPropertyValue("--c")}">${scene.dataset.nav}</a>`).join(""));

  const fade = () => {
    links.classList.toggle("fade-l", links.scrollLeft > 1);
    links.classList.toggle("fade-r", links.scrollLeft < links.scrollWidth - links.clientWidth - 1);
  };
  links.addEventListener("scroll", fade, { passive: true });
  const watch = new ResizeObserver(fade);
  [links, ...links.children].forEach((el) => watch.observe(el));
  const centerX = (el: Element) => {
    const { left, width } = el.getBoundingClientRect();
    return left + width / 2;
  };

  let current = -1;
  let timers: ReturnType<typeof setTimeout>[] = [];
  let auto: ReturnType<typeof setTimeout>;
  const play = (scene: HTMLElement) => {
    timers.forEach(clearTimeout);
    clearTimeout(auto);
    timers = [];
    const all = [...scene.querySelectorAll<HTMLElement>("[data-seq]")];
    const chats = [...scene.querySelectorAll(".chatb")];
    const loop = () => {
      all.forEach((el) => el.classList.remove("in"));
      const seq = all.filter((el) => el.getClientRects().length).sort((a, b) => +a.dataset.seq! - +b.dataset.seq!);
      seq.forEach((el, k) => (k ? timers.push(setTimeout(() => el.classList.add("in"), k * 900)) : el.classList.add("in")));
      timers.push(setTimeout(() => {
        const at = chats.findIndex((c) => c.classList.contains("on"));
        chats.forEach((c, k) => c.classList.toggle("on", k === (at + 1) % chats.length));
        loop();
      }, seq.length * 900 + 3800));
    };
    if (all.length && !REDUCED) loop();
    else all.forEach((el) => el.classList.add("in"));
    const chips = scene.querySelector<HTMLElement>("[data-cycle]");
    if (!chips) return;
    const rows = [...scene.querySelectorAll(".sets .row")];
    const items = [...chips.children];
    const step = +chips.dataset.cycle! || 2600;
    chips.style.setProperty("--step", `${step}ms`);
    let k = 0;
    const pick = (j: number) => {
      k = j;
      items.forEach((chip, n) => {
        chip.classList.toggle("on", n === k);
        chip.querySelector("[role=tab]")?.setAttribute("aria-selected", String(n === k));
      });
      rows.forEach((row, n) => row.classList.toggle("on", n === k));
    };
    pick(0);
    const tick = () => {
      pick((k + 1) % items.length);
      auto = setTimeout(tick, step);
    };
    const choose = (e: Event) => {
      const j = items.findIndex((item) => item.contains(e.target as Node));
      if (j < 0) return;
      clearTimeout(auto);
      chips.classList.add("fermo");
      pick(j);
    };
    chips.onclick = chips.onpointerover = choose;
    chips.querySelectorAll<HTMLElement>("button").forEach((button) => (button.onfocus = choose));
    chips.onpointerleave = (e) => {
      if (e.pointerType !== "mouse" || REDUCED) return;
      chips.classList.remove("fermo");
      auto = setTimeout(tick, step);
    };
    if (!REDUCED) auto = setTimeout(tick, step);
  };

  const show = (n: number) => {
    if (n === current) return;
    current = n;
    scenes.forEach((scene, k) => {
      scene.classList.toggle("on", k === n);
      scene.inert = k !== n;
    });
    document.body.dataset.s = String(n % 7);
    history.replaceState(null, "", n ? `#${scenes[n].id}` : location.pathname + location.search);
    const active = [...links.children].find((a) => (a as HTMLAnchorElement).hash === `#${scenes[n].id}`);
    [...links.children].forEach((a) => a.toggleAttribute("aria-current", a === active));
    active && links.scrollBy({ left: centerX(active) - centerX(links), behavior: REDUCED ? "auto" : "smooth" });
    play(scenes[n]);
  };
  const sync = () => {
    nav.classList.toggle("mini", scrollY > 40);
    totop.classList.toggle("on", scrollY > 0.35 * (document.documentElement.scrollHeight - innerHeight));
    if (stacked.matches) {
      timers.forEach(clearTimeout);
      return scenes.forEach((scene) => {
        scene.inert = false;
        scene.classList.remove("on");
      });
    }
    show(Math.min(scenes.length - 1, Math.max(0, Math.round(scrollY / height()))));
  };
  // iOS Safari aggiorna la scena agganciata solo a fine trascinamento: uno scroll da codice con lo snap acceso rimbalza o salta di scena (WebKit 245722, 300086). Si scorre a snap spento e lo si riaccende dopo il frame, così l'aggancio riparte dalla posizione nuova.
  const go = (n: number) => {
    const root = document.documentElement;
    root.style.scrollSnapType = "none";
    scrollTo({ top: n * height(), behavior: "instant" });
    requestAnimationFrame(() => requestAnimationFrame(() => root.style.removeProperty("scroll-snap-type")));
  };
  addEventListener("scroll", () => requestAnimationFrame(sync), { passive: true });
  addEventListener("resize", sync);
  document.addEventListener("click", (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
    const n = link && link.pathname === location.pathname ? scenes.findIndex((scene) => scene.id === (link.hash.slice(1) || "top")) : -1;
    if (n < 0 || stacked.matches) return;
    event.preventDefault();
    go(n);
  });
  const start = scenes.findIndex((scene) => scene.id === location.hash.slice(1));
  const toStart = () => start > 0 && !stacked.matches && go(start);
  toStart();
  addEventListener("load", toStart, { once: true });
  stacked.addEventListener("change", () => {
    current = -1;
    sync();
  });
  sync();
};
