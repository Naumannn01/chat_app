const socket = io();

const params = new URLSearchParams(window.location.search);
let currentRoom = params.get("room") || sessionStorage.getItem("room") || "general";
const storedPassword = sessionStorage.getItem("password");
const username = sessionStorage.getItem("username");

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

if (storedPassword) {
  socket.emit("join room", { room: currentRoom, password: storedPassword, user: username });
} else {
  const password = prompt(`Enter password for room "${currentRoom}":`);
  if (password) {
    sessionStorage.setItem("password", password);
    socket.emit("join room", { room: currentRoom, password, user: username });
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

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;

  const msgObj = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    room: currentRoom,
    user: username,
    msg: text,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    status: "sent"
  };

  socket.emit("chat message", msgObj);
  renderMessage(msgObj);
  input.value = "";
  socket.emit("stop typing", { room: currentRoom, user: username });
});

socket.on("chat history", (history) => {
  messages.innerHTML = "";
  history.forEach(msgObj => renderMessage(msgObj));
});

socket.on("chat message", (msgObj) => {
  const existing = document.querySelector(`[data-id="${msgObj.id}"]`);
  if (!existing) renderMessage(msgObj);

  if (msgObj.user !== username) {
    socket.emit("message delivered", { room: currentRoom, msgId: msgObj.id });
    if (document.hasFocus()) {
      socket.emit("message seen", { room: currentRoom, msgId: msgObj.id });
    }
  }
});

socket.on("update status", ({ msgId, status }) => {
  const statusEl = document.querySelector(`[data-id="${msgId}"] .status`);
  if (statusEl) statusEl.innerHTML = renderTicks(status);
});

logoutBtn.onclick = () => socket.emit("logout");
socket.on("logged out", () => {
  sessionStorage.clear();
  window.location.href = "index.html";
});

input.addEventListener("input", () => socket.emit("typing", { room: currentRoom, user: username }));
let typingTimeout;
input.addEventListener("keyup", () => {
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => socket.emit("stop typing", { room: currentRoom, user: username }), 1000);
});

socket.on("typing", (data) => {
  if (data.user !== username) typingIndicator.textContent = `${data.user} is typing...`;
});
socket.on("stop typing", () => typingIndicator.textContent = "");

socket.on("system message", (msg) => {
  const li = document.createElement("li");
  li.textContent = msg;
  li.classList.add("system-message");
  messages.appendChild(li);
});

socket.on("users list", (usernames) => {
  const usersList = document.getElementById("usersList");
  usersList.innerHTML = "";
  usernames.forEach(name => {
    const li = document.createElement("li");
    li.textContent = name;
    usersList.appendChild(li);
  });
});

window.addEventListener("focus", markVisibleOthersAsSeen);
messages.addEventListener("scroll", () => {
  const nearBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 10;
  if (nearBottom) markVisibleOthersAsSeen();
});

function renderMessage(msgObj) {
  const li = document.createElement("li");
  li.setAttribute("data-id", msgObj.id);

  li.innerHTML = `
    <strong>${msgObj.user}</strong> <span class="time">${msgObj.time || ""}</span><br>
    ${escapeHtml(msgObj.msg)}
    <span class="status">${renderTicks(msgObj.status)}</span>
  `;

  li.classList.add(msgObj.user === username ? "my-message" : "other-message");
  messages.appendChild(li);
  messages.scrollTop = messages.scrollHeight;
}

// Render tick marks based on status
function renderTicks(status) {
  if (status === "sent") return "✔";
  if (status === "delivered") return "✔✔";
  if (status === "seen") return "<span style='color:#3399ff'>✔✔</span>";
  return "";
}

// Mark visible other-user messages as seen
function markVisibleOthersAsSeen() {
  const items = Array.from(messages.children);
  items.forEach((li) => {
    const isOther = li.classList.contains("other-message");
    const rect = li.getBoundingClientRect();
    const visible = rect.top >= 0 && rect.bottom <= (window.innerHeight || document.documentElement.clientHeight);
    if (isOther && visible) {
      const id = li.getAttribute("data-id");
      if (id) {
        socket.emit("message seen", { room: currentRoom, msgId: id });
      }
    }
  });
}

// Escape HTML to prevent injection
function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

// Optional: switch room function
window.switchRoom = (roomName) => {
  const password = prompt(`Enter password to join "${roomName}":`);
  if (!password) return;
  sessionStorage.setItem("room", roomName);
  sessionStorage.setItem("password", password);
  currentRoom = roomName;
  document.getElementById("roomName").textContent = `Room: ${currentRoom}`;
  socket.emit("logout");
  socket.emit("join room", { room: roomName, password, user: username });
  messages.innerHTML = "";
};

function scrollToBottom() {
  messages.scrollTop = messages.scrollHeight;
}

// Always scroll when new messages arrive
socket.on("chat message", (msgObj) => {
  const existing = document.querySelector(`[data-id="${msgObj.id}"]`);
  if (!existing) renderMessage(msgObj);
  scrollToBottom();
});

// Force scroll when input gains focus (keyboard opens)
input.addEventListener("focus", () => {
  setTimeout(scrollToBottom, 300); // delay so keyboard has time to resize viewport
});

const roomsBtn = document.getElementById("roomsBtn");
const usersBtn = document.getElementById("usersBtn");
const roomsSidebar = document.getElementById("roomsSidebar");
const usersSidebar = document.getElementById("usersSidebar");
const overlay = document.getElementById("overlay");

function closeSidebars() {
  roomsSidebar.classList.remove("active");
  usersSidebar.classList.remove("active");
  overlay.classList.remove("active");
}

roomsBtn.addEventListener("click", () => {
  roomsSidebar.classList.toggle("active");
  usersSidebar.classList.remove("active");
  overlay.classList.toggle("active", roomsSidebar.classList.contains("active"));
});

usersBtn.addEventListener("click", () => {
  usersSidebar.classList.toggle("active");
  roomsSidebar.classList.remove("active");
  overlay.classList.toggle("active", usersSidebar.classList.contains("active"));
});

overlay.addEventListener("click", closeSidebars);
