import { animate, inView, scroll, stagger } from "motion";
import { $, $$, REDUCED, bindWaitlist } from "./shared";
import graph from "./graph.svg?raw";

const SHOWN = { opacity: 1, transform: "translateY(0px) scale(1)", filter: "blur(0px)" };
const EASE = [0.16, 1, 0.3, 1] as const;
// Ogni titolo disegna il reticolo in un punto e con un verso diversi, così la pagina non ripete mai la stessa figura.
const SPOTS = ["right:-6%;top:-6%", "left:-12%;top:4%;scale:-1 1", "right:-10%;bottom:-8%;rotate:180deg", "left:-6%;bottom:-12%;scale:1 -1", "right:8%;top:14%;rotate:12deg"];

if (!REDUCED) {
  $$("[data-split]").forEach((heading, k) => {
    const net = Object.assign(document.createElement("div"), { className: "net", innerHTML: graph });
    net.setAttribute("aria-hidden", "true");
    net.style.cssText = SPOTS[k % SPOTS.length];
    heading.closest("section")!.prepend(net);
    heading.setAttribute("aria-label", heading.textContent!.replace(/\s+/g, " ").trim());
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    while (walker.nextNode()) texts.push(walker.currentNode as Text);
    texts.forEach((text) =>
      text.replaceWith(
        ...text.data.split(/(\s+)/).map((word) => {
          if (!word.trim()) return word;
          const outer = Object.assign(document.createElement("span"), { className: "w" });
          outer.setAttribute("aria-hidden", "true");
          outer.append(Object.assign(document.createElement("span"), { className: "wi", textContent: word }));
          return outer;
        }),
      ),
    );
    heading.style.visibility = "visible";
    inView(
      heading,
      () => {
        animate(heading.querySelectorAll(".wi"), { transform: "translateY(0%)" }, { duration: 0.9, ease: EASE, delay: stagger(0.07) });
        animate(net.querySelectorAll("line"), { strokeDashoffset: ["1px", "0px"] }, { duration: 1.6, ease: EASE, delay: stagger(0.06) });
        animate(net.querySelectorAll("circle"), { opacity: 1 }, { duration: 0.6, delay: stagger(0.08, { startDelay: 0.5 }) });
      },
      { amount: 0.3 },
    );
  });

  const show = (targets: Element[]) => animate(targets, SHOWN, { duration: 0.9, ease: EASE, delay: stagger(0.12) });
  inView("[data-reveal]", (el) => void show([el]), { amount: 0.3 });
  inView("[data-reveal-stagger]", (el) => void show([...el.children]), { margin: "0px 0px -30% 0px" });

  const heroText = $("[data-hero-fade]");
  scroll(
    (progress) => {
      const fade = Math.min(progress / 0.6, 1);
      heroText.style.opacity = String(1 - fade);
      heroText.style.transform = `translateY(${-80 * fade}px)`;
    },
    { target: $("#hero"), offset: ["start start", "end start"] },
  );
}

const form = $<HTMLFormElement>("#candidatura");
const closed = document.documentElement.dataset.pilot === "closed";
const params = new URLSearchParams(location.search);
$$<HTMLInputElement>("[data-utm]").forEach((input) => {
  const value = params.get(input.dataset.utm!) ?? "";
  input.value = /^[\w.-]{1,64}$/.test(value) ? value : "";
});
$$<HTMLInputElement>("[data-partner]").forEach((input) => {
  const code = (params.get(input.dataset.partner!) ?? "").toUpperCase();
  if (!/^[A-Z0-9-]{3,16}$/.test(code)) return;
  Object.assign(input, { value: code, readOnly: true });
  input.classList.add("field-locked");
});
if (closed) {
  $$<HTMLFieldSetElement>("fieldset").forEach((fieldset) => (fieldset.disabled = true));
  form.dataset.ok = form.dataset.okClosed;
}

bindWaitlist(form, (data) => ({
  ...Object.fromEntries([...data].filter(([key, value]) => value !== "" && key !== "cf-turnstile-response")),
  consent: true,
  pilotTerms: data.has("pilotTerms"),
  marketing: data.has("marketing"),
  source: form.dataset.source ?? (closed ? "launch" : "pilot"),
}));

addEventListener("scroll", () => $("#nav").classList.toggle("mini", scrollY > 40), { passive: true });
