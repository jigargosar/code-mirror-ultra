// The popup in the top right corner.
const toast = document.getElementById("toast");
let timer;

// ms = 0 keeps it open until the next message.
export function showToast(message, ms) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(timer);
  if (ms > 0) timer = setTimeout(() => { toast.hidden = true; }, ms);
}
