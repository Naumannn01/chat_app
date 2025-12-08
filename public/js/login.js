// public/js/login.js
const socket = io();

document.getElementById("joinBtn").onclick = () => {
  const username = document.getElementById("username").value.trim();
  if (!username) {
    alert("Please enter a username.");
    return;
  }

  const room = document.getElementById("room").value.trim() || "general";
  const password = document.getElementById("password").value.trim();

  // Save login info in session
  sessionStorage.setItem("username", username);
  sessionStorage.setItem("room", room);
  sessionStorage.setItem("password", password);
  sessionStorage.setItem("role", "user");

  socket.emit("join room", { room, password });
};

document.getElementById("adminTopBtn").onclick = () => {
  const username = document.getElementById("username")?.value.trim() || "Admin";
  const password = prompt("Enter ADMIN password:");
  if (!password) return;

  sessionStorage.setItem("username", username);
  sessionStorage.setItem("room", "admin");
  sessionStorage.setItem("password", password);
  sessionStorage.setItem("role", "admin");

  socket.emit("join room", { room: "admin", password });
};

socket.on("room joined", (room) => {
  window.location.href = `chat.html?room=${encodeURIComponent(room)}`;
});

socket.on("admin joined", () => {
  window.location.href = "admin.html";
});

socket.on("room denied", (msg) => {
  alert(msg);
  sessionStorage.clear();
});
