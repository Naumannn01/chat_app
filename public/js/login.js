// public/js/login.js
const socket = io();

document.getElementById("joinBtn").onclick = () => {
  const room = document.getElementById("room").value.trim() || "general";
  const password = document.getElementById("password").value.trim();

  // Try joining on this socket (for feedback), and store credentials for the next page
  socket.emit("join room", { room, password });

  // Persist for chat.html
  sessionStorage.setItem("role", "user");
  sessionStorage.setItem("room", room);
  sessionStorage.setItem("password", password);
};

document.getElementById("adminTopBtn").onclick = () => {
  const password = prompt("Enter ADMIN password:");
  if (!password) return;

  socket.emit("join room", { room: "admin", password });

  // Persist for admin.html
  sessionStorage.setItem("role", "admin");
  sessionStorage.setItem("room", "admin");
  sessionStorage.setItem("password", password);
};

socket.on("room joined", (room) => {
  window.location.href = `chat.html?room=${encodeURIComponent(room)}`;
});

socket.on("admin joined", () => {
  window.location.href = "admin.html";
});

socket.on("room denied", (msg) => {
  alert(msg);
  // Clean up if bad password
  sessionStorage.removeItem("role");
  sessionStorage.removeItem("room");
  sessionStorage.removeItem("password");
});
