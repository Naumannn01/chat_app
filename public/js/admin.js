// public/js/admin.js
const socket = io();

// Rejoin admin on page load using stored admin password
const role = sessionStorage.getItem("role");
const password = sessionStorage.getItem("password");

if (role === "admin" && password) {
  socket.emit("join room", { room: "admin", password });
} else {
  // Fallback: prompt for admin password
  const pwd = prompt("Enter ADMIN password:");
  if (!pwd) {
    alert("Admin password required.");
    window.location.href = "index.html";
  } else {
    sessionStorage.setItem("role", "admin");
    sessionStorage.setItem("room", "admin");
    sessionStorage.setItem("password", pwd);
    socket.emit("join room", { room: "admin", password: pwd });
  }
}

const messages = document.getElementById("messages");
const logoutBtn = document.getElementById("logoutBtn");
const broadcastBtn = document.getElementById("broadcastBtn");
const broadcastMsg = document.getElementById("broadcastMsg");

broadcastBtn.onclick = () => {
  const text = broadcastMsg.value.trim();
  if (!text) return;
  socket.emit("admin broadcast", text);
  broadcastMsg.value = "";
};

socket.on("chat message", (msg) => {
  const li = document.createElement("li");
  li.textContent = msg;
  messages.appendChild(li);
  messages.scrollTop = messages.scrollHeight;
});

logoutBtn.onclick = () => {
  socket.emit("logout");
};

socket.on("logged out", () => {
  sessionStorage.removeItem("role");
  sessionStorage.removeItem("room");
  sessionStorage.removeItem("password");
  window.location.href = "index.html";
});

socket.on("room denied", (msg) => {
  alert(msg);
  window.location.href = "index.html";
});
