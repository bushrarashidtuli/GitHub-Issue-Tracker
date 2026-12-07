const DEMO_USERNAME = "admin";
const DEMO_PASSWORD = "admin123";
const HOME_PAGE_URL = "./home.html";

const loginForm = document.getElementById("login-form");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const loginError = document.getElementById("login-error");

function showError(message) {
  if (!loginError) {
    alert(message);
    return;
  }
  loginError.textContent = message;
  loginError.classList.remove("hidden");
}

function clearError() {
  if (!loginError) return;
  loginError.textContent = "";
  loginError.classList.add("hidden");
}

if (localStorage.getItem("isLoggedIn") === "true") {
  window.location.href = HOME_PAGE_URL;
}

loginForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  clearError();

  const username = usernameInput?.value.trim() || "";
  const password = passwordInput?.value || "";

  if (!username || !password) {
    showError("Please enter both username and password.");
    return;
  }

  if (username === DEMO_USERNAME && password === DEMO_PASSWORD) {
    localStorage.setItem("isLoggedIn", "true");
    localStorage.setItem("issueTrackerUser", username);
    window.location.href = HOME_PAGE_URL;
  } else {
    showError("Invalid username or password. Use admin / admin123.");
  }
});