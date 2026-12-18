// Form helpers shared by auth pages and the dashboard.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function passwordChecks(pw) {
  return {
    length: pw.length >= 8,
    letter: /[A-Za-z]/.test(pw),
    number: /\d/.test(pw),
    mixed: /[a-z]/.test(pw) && /[A-Z]/.test(pw) || /[^A-Za-z0-9]/.test(pw),
  };
}

export function passwordScore(pw) {
  if (!pw) return 0;
  const c = passwordChecks(pw);
  let s = [c.length, c.letter && c.number, c.mixed].filter(Boolean).length;
  if (pw.length >= 12 && s === 3) s = 4;
  return Math.max(1, s);
}

/** Wires every .toggle-pass button inside root to show/hide its password input. */
export function wirePasswordToggles(root = document) {
  root.querySelectorAll(".toggle-pass").forEach((btn) => {
    const input = btn.parentElement.querySelector("input");
    btn.addEventListener("click", () => {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.setAttribute("aria-pressed", String(show));
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
      input.focus({ preventScroll: true });
    });
  });
}

/** Sets or clears an inline error on a field wrapper. Returns true when valid. */
export function setFieldError(input, message) {
  const field = input.closest(".field");
  const slot = field?.querySelector(".error-text");
  field?.classList.toggle("invalid", Boolean(message));
  field?.classList.toggle("valid", !message && input.value !== "");
  input.setAttribute("aria-invalid", message ? "true" : "false");
  if (slot) slot.textContent = message || "";
  return !message;
}

/** Validates on blur, then live once a field has been touched. */
export function liveValidate(input, validator) {
  let touched = false;
  const run = () => setFieldError(input, validator(input.value));
  input.addEventListener("blur", () => { touched = true; run(); });
  input.addEventListener("input", () => touched && run());
  return run;
}

export function setBusy(button, busy, label) {
  if (busy) {
    button.dataset.label ??= button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spin" aria-hidden="true"></span>${label || "Please wait…"}`;
  } else {
    button.disabled = false;
    if (button.dataset.label) button.innerHTML = button.dataset.label;
  }
}

export function showAlert(el, type, message) {
  el.className = `alert ${type} show`;
  el.setAttribute("role", type === "error" ? "alert" : "status");
  el.textContent = message;
}

export function hideAlert(el) {
  el.className = "alert";
  el.textContent = "";
}

export function wireStrength(input, meter, rules) {
  input.addEventListener("input", () => {
    meter.dataset.score = String(passwordScore(input.value));
    if (rules) {
      const c = passwordChecks(input.value);
      rules.querySelectorAll("[data-rule]").forEach((li) => li.classList.toggle("ok", c[li.dataset.rule]));
    }
  });
}

export function validatePassword(pw) {
  if (!pw) return "Enter a password.";
  const c = passwordChecks(pw);
  if (!c.length) return "Use at least 8 characters.";
  if (!c.letter || !c.number) return "Include at least one letter and one number.";
  return "";
}
