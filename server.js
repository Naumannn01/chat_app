const fs = require("fs");
const HISTORY_FILE = "messages.json";
const ARCHIVE_FILE = "archive.json";

function loadFile(file) {
  if (fs.existsSync(file)) {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  }
  return {};
}
function saveFile(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

let messageHistory = loadFile(HISTORY_FILE);
let archiveHistory = loadFile(ARCHIVE_FILE);

require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
function updateMessageStatus(room, msgId, status) {
  const msgs = messageHistory[room];
  if (!msgs) return null;
  const msg = msgs.find((m) => m.id === msgId);
  if (!msg) return null;
  msg.status = status;
  saveFile(HISTORY_FILE, messageHistory);
  return msg;
}

io.on("connection", (socket) => {
  socket.on("join room", ({ room, password, user }) => {
    const defaultRoom = process.env.DEFAULT_ROOM || "general";
    if (password === process.env.ROOM_PASSWORD) {
      const targetRoom = room || defaultRoom;
      socket.join(targetRoom);
      socket.username = user;
      socket.emit("room joined", targetRoom);

      if (messageHistory[targetRoom]) {
        socket.emit("chat history", messageHistory[targetRoom]);
      }

      socket.to(targetRoom).emit("system message", `${user} joined the room`);
      updateUsersList(targetRoom);
    } else {
      socket.emit("room denied", "Invalid password");
    }
  });

  socket.on("chat message", (msgObj) => {
    if (!msgObj?.room) return;
    if (!msgObj.time) {
      msgObj.time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    if (!msgObj.id) msgObj.id = generateId();
    msgObj.status = "sent";

    if (!messageHistory[msgObj.room]) messageHistory[msgObj.room] = [];
    messageHistory[msgObj.room].push(msgObj);

    if (messageHistory[msgObj.room].length > 50) {
      const excess = messageHistory[msgObj.room].splice(0, messageHistory[msgObj.room].length - 50);
      if (!archiveHistory[msgObj.room]) archiveHistory[msgObj.room] = [];
      archiveHistory[msgObj.room].push(...excess);
      saveFile(ARCHIVE_FILE, archiveHistory);
    }
    saveFile(HISTORY_FILE, messageHistory);

    io.to(msgObj.room).emit("chat message", msgObj);
  });

  socket.on("message delivered", ({ room, msgId }) => {
    const updated = updateMessageStatus(room, msgId, "delivered");
    if (updated) io.to(room).emit("update status", { msgId, status: "delivered" });
  });

  socket.on("message seen", ({ room, msgId }) => {
    const updated = updateMessageStatus(room, msgId, "seen");
    if (updated) io.to(room).emit("update status", { msgId, status: "seen" });
  });

  socket.on("typing", (data) => socket.to(data.room).emit("typing", data));
  socket.on("stop typing", (data) => socket.to(data.room).emit("stop typing", data));

  socket.on("logout", () => {
    for (const room of socket.rooms) {
      if (room !== socket.id) {
        socket.to(room).emit("system message", `${socket.username} left the room`);
        socket.leave(room);
        updateUsersList(room);
      }
    }
    socket.emit("logged out", "You have left the room");
  });

  socket.on("disconnect", () => {
    for (const room of socket.rooms) {
      if (room !== socket.id) {
        socket.to(room).emit("system message", `${socket.username} disconnected`);
        updateUsersList(room);
      }
    }
  });

  function updateUsersList(room) {
    const clients = Array.from(io.sockets.adapter.rooms.get(room) || []);
    const usernames = clients.map(id => io.sockets.sockets.get(id)?.username).filter(Boolean);
    io.to(room).emit("users list", usernames);
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
