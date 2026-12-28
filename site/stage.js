// Pictures that become the demo that they show. One runs at a time, and the first flies by itself whenever it is in sight. Without this
// script the links open the demos.
const still = matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData;
const canRun = navigator.gpu && WebAssembly.Suspending;
const stages = [...document.querySelectorAll(".stage")];
const flier = stages.find((s) => "flies" in s.dataset);

const frameOf = (stage) => stage.querySelector("iframe");

function stop(stage) {
  frameOf(stage)?.remove();
  stage.classList.remove("runs");
  stage.parentElement.classList.remove("held");
}

/** Shows the demo in place of its picture once it has something to show. */
function start(stage, src) {
  if (frameOf(stage)) return frameOf(stage);
  stages.forEach(stop);
  const frame = document.createElement("iframe");
  Object.assign(frame, { src, title: stage.dataset.name, allow: "fullscreen; gamepad" });
  stage.append(frame);
  frame.addEventListener("load", () => {
    const { contentWindow: inside, contentDocument: page } = frame;
    inside.addEventListener("keydown", (e) => { if (e.key === "Escape") release(stage); });
    const says = page.querySelector("[role=status]");
    const watch = setInterval(() => {
      if (!frame.isConnected) return clearInterval(watch);
      if (says.textContent === "Loading…") return;
      clearInterval(watch);
      // Whatever it says now is why it does not run. Only whoever asked for it wants to know.
      if (says.textContent && frame.inert) return stop(stage);
      // A world takes a moment to be made. One that nobody asked for can take its time.
      setTimeout(() => { if (says.textContent && frame.inert) stop(stage); else if (frame.isConnected) stage.classList.add("runs"); }, says.textContent ? 0 : frame.inert ? 2500 : 500);
    }, 100);
  });
  return frame;
}

/** Hands a demo over to whoever clicked. */
function take(stage, src) {
  const frame = start(stage, src);
  frame.inert = false;
  stage.parentElement.classList.add("held");
  frame.focus();
  frame.contentWindow.focus();
}
function release(stage) {
  stage.parentElement.classList.remove("held");
  if (stage === flier && !still) frameOf(stage).inert = true;
  else stop(stage);
  stage.parentElement.querySelector(".start").focus();
}

for (const stage of stages) {
  const link = stage.parentElement.querySelector(".start");
  link.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    take(stage, link.href);
  });
  new IntersectionObserver(([{ isIntersecting }]) => {
    if (stage !== flier) return;
    if (!isIntersecting && still) stop(stage);
    else if (!isIntersecting) stage.parentElement.classList.remove("held");
    else if (canRun && !still) start(stage, link.href).inert = true;
  }, { threshold: 0.4 }).observe(stage);
}
