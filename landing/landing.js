const themeButton = document.getElementById("theme-toggle");
let theme;
try {
  theme = localStorage.getItem("ebtest-landing-theme");
} catch {
  /* Optional preference. */
}
if (!theme)
  theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
function applyTheme() {
  document.documentElement.classList.toggle("dark", theme === "dark");
  themeButton.setAttribute("aria-pressed", String(theme === "dark"));
  const key =
    theme === "dark"
      ? "navigation.themeToggleLight"
      : "navigation.themeToggleDark";
  themeButton.setAttribute(
    "aria-label",
    window.i18n?.getNestedTranslation(key) || "Toggle color theme",
  );
  themeButton.title = themeButton.getAttribute("aria-label");
}
applyTheme();
themeButton.addEventListener("click", () => {
  theme = theme === "dark" ? "light" : "dark";
  applyTheme();
  try {
    localStorage.setItem("ebtest-landing-theme", theme);
  } catch {
    /* Optional preference. */
  }
});
document.getElementById("year").textContent = new Date().getFullYear();
const questions = window.i18n.getNestedTranslation("demo.questions");
let current = 0;
let selected = null;
const answers = document.getElementById("demo-answers");
const explanation = document.querySelector(".sample-explanation");
const hint = document.querySelector(".sample-hint");
const feedback = document.getElementById("demo-feedback");
const next = document.getElementById("demo-next");
const study = document.querySelector(".demo-study");
const text = (key, fallback) =>
  window.i18n?.getNestedTranslation(key) || fallback;

const languageSelector = document.getElementById("language-selector");
hint.querySelector("a").addEventListener("click", (event) => {
  event.preventDefault();
  languageSelector.scrollIntoView({ block: "nearest", behavior: "instant" });
  languageSelector.focus();
  try {
    languageSelector.showPicker?.();
  } catch {
    // The focused selector still works when the browser blocks showPicker.
  }
});

function renderDemo() {
  const question = questions[current];
  document.getElementById("demo-question").textContent = question.question;
  document.getElementById("demo-translation").textContent =
    question.translatedQuestion || "";
  document.getElementById("demo-explanation").textContent =
    question.explanation;
  explanation.open = selected !== null;
  study.href = question.studyHref;
  document.getElementById("demo-number").textContent =
    `${String(current + 1).padStart(2, "0")} / ${String(questions.length).padStart(2, "0")}`;
  answers.replaceChildren();
  question.answers.forEach((answer, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dir = "ltr";
    button.setAttribute("aria-pressed", String(selected === index));
    const letter = document.createElement("span");
    letter.textContent = String.fromCharCode(65 + index);
    letter.setAttribute("aria-hidden", "true");
    const original = document.createElement("bdi");
    original.lang = "de";
    original.textContent = answer;
    button.append(letter, original);
    if (question.translatedAnswers) {
      const translation = document.createElement("small");
      translation.dir = document.documentElement.dir;
      translation.textContent = question.translatedAnswers[index];
      button.append(translation);
    }
    if (selected !== null) {
      button.disabled = true;
      if (index === question.correct) button.classList.add("correct");
      else if (index === selected) button.classList.add("wrong");
    }
    button.addEventListener("click", () => {
      selected = index;
      renderDemo();
    });
    answers.append(button);
  });
  hint.hidden = selected !== null;
  feedback.textContent =
    selected === null
      ? ""
      : selected === question.correct
        ? text("demo.correct", "That’s right. A good start!")
        : text("demo.wrong", "A little more learned. Keep going.");
}
next.addEventListener("click", () => {
  current = (current + 1) % questions.length;
  selected = null;
  renderDemo();
});
renderDemo();
