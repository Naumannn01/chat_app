// public/js/chat.js
const socket = io();

// Get room from URL or session
const params = new URLSearchParams(window.location.search);
let currentRoom = params.get("room") || sessionStorage.getItem("room") || "general";

// Read stored credentials to rejoin on this new socket
const storedPassword = sessionStorage.getItem("password");

document.getElementById("roomName").textContent = `Room: ${currentRoom}`;
const messages = document.getElementById("messages");
const form = document.getElementById("chat-form");
const input = document.getElementById("m");
const logoutBtn = document.getElementById("logoutBtn");

// Ensure we rejoin the room on this page load
if (storedPassword) {
  socket.emit("join room", { room: currentRoom, password: storedPassword });
} else {
  // Fallback: ask user for password if session is missing
  const password = prompt(`Enter password for room "${currentRoom}":`);
  if (password) {
    sessionStorage.setItem("password", password);
    socket.emit("join room", { room: currentRoom, password });
  } else {
    alert("Password required.");
    window.location.href = "index.html";
  }
}

socket.on("room joined", (room) => {
  currentRoom = room;
  document.getElementById("roomName").textContent = `Room: ${currentRoom}`;
});

socket.on("room denied", (msg) => {
  alert(msg);
  window.location.href = "index.html";
});

// Send message
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  socket.emit("chat message", { room: currentRoom, msg: text });
  input.value = "";
});

// Receive message
socket.on("chat message", (msg) => {
  const li = document.createElement("li");
  li.textContent = msg;
  messages.appendChild(li);
  messages.scrollTop = messages.scrollHeight;
});

// Logout
logoutBtn.onclick = () => {
  socket.emit("logout");
};

socket.on("logged out", () => {
  // Clear session and go back
  sessionStorage.removeItem("role");
  sessionStorage.removeItem("room");
  sessionStorage.removeItem("password");
  window.location.href = "index.html";
});

// Switch room
window.switchRoom = (roomName) => {
  const password = prompt(`Enter password to join "${roomName}":`);
  if (!password) return;
  // Update session and rejoin
  sessionStorage.setItem("room", roomName);
  sessionStorage.setItem("password", password);
  currentRoom = roomName;
  document.getElementById("roomName").textContent = `Room: ${currentRoom}`;

  // Leave previous rooms server-side, then join new
  socket.emit("logout");
  socket.emit("join room", { room: roomName, password });
  messages.innerHTML = "";
};
