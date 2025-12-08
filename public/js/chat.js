// public/js/chat.js
const socket = io();

const params = new URLSearchParams(window.location.search);
let currentRoom = params.get("room") || sessionStorage.getItem("room") || "general";
const storedPassword = sessionStorage.getItem("password");
const username = sessionStorage.getItem("username");

// Enforce login: redirect if no username
if (!username) {
  alert("You must log in first.");
  window.location.href = "index.html";
}

document.getElementById("roomName").textContent = `Room: ${currentRoom}`;
const messages = document.getElementById("messages");
const form = document.getElementById("chat-form");
const input = document.getElementById("m");
const logoutBtn = document.getElementById("logoutBtn");
const typingIndicator = document.getElementById("typingIndicator");

// Rejoin the room
if (storedPassword) {
  socket.emit("join room", { room: currentRoom, password: storedPassword });
} else {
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

  const msgObj = {
    room: currentRoom,
    user: username,
    msg: text,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };

  socket.emit("chat message", msgObj);
  input.value = "";
  socket.emit("stop typing", { room: currentRoom, user: username }); // clear typing indicator
});

// Display history
socket.on("chat history", (history) => {
  messages.innerHTML = "";
  history.forEach(msgObj => renderMessage(msgObj));
});

// Display new messages
socket.on("chat message", (msgObj) => {
  renderMessage(msgObj);
});

// Logout
logoutBtn.onclick = () => {
  socket.emit("logout");
};

socket.on("logged out", () => {
  sessionStorage.clear();
  window.location.href = "index.html";
});

// Typing indicator events
input.addEventListener("input", () => {
  socket.emit("typing", { room: currentRoom, user: username });
});

let typingTimeout;
input.addEventListener("keyup", () => {
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    socket.emit("stop typing", { room: currentRoom, user: username });
  }, 1000);
});

socket.on("typing", (data) => {
  if (data.user !== username) {
    typingIndicator.textContent = `${data.user} is typing...`;
  }
});

socket.on("stop typing", (data) => {
  typingIndicator.textContent = "";
});

// Helper: render message
function renderMessage(msgObj) {
  if (typeof msgObj === "string") {
    const li = document.createElement("li");
    li.textContent = msgObj;
    messages.appendChild(li);
    return;
  }

  const li = document.createElement("li");
  li.innerHTML = `<strong>${msgObj.user}</strong> <span class="time">${msgObj.time || ""}</span><br>${msgObj.msg}`;
  li.classList.add(msgObj.user === username ? "my-message" : "other-message");
  messages.appendChild(li);
  messages.scrollTop = messages.scrollHeight;
}




// Switch room
window.switchRoom = (roomName) => {
  const password = prompt(`Enter password to join "${roomName}":`);
  if (!password) return;
  sessionStorage.setItem("room", roomName);
  sessionStorage.setItem("password", password);
  currentRoom = roomName;
  document.getElementById("roomName").textContent = `Room: ${currentRoom}`;

  socket.emit("logout");
  socket.emit("join room", { room: roomName, password });
  messages.innerHTML = "";
};
