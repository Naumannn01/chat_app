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

// Load persisted history and archive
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

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // Room join
  socket.on("join room", ({ room, password }) => {
    const defaultRoom = process.env.DEFAULT_ROOM || "general";

    if (password === process.env.ROOM_PASSWORD) {
      const targetRoom = room || defaultRoom;
      socket.join(targetRoom);
      socket.emit("room joined", targetRoom);

      // Send last 50 messages to new user
      if (messageHistory[targetRoom]) {
        socket.emit("chat history", messageHistory[targetRoom]);
      }
    } else if (password === process.env.ADMIN_PASSWORD) {
      socket.join("admin");
      socket.emit("admin joined", "Admin access granted");
    } else {
      socket.emit("room denied", "Invalid password");
    }
  });

  // Normal chat messages
  socket.on("chat message", (msgObj) => {
    if (!msgObj?.room) return;

    // Add timestamp if missing
    if (!msgObj.time) {
      msgObj.time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    if (!messageHistory[msgObj.room]) {
      messageHistory[msgObj.room] = [];
    }

    messageHistory[msgObj.room].push(msgObj);

    // If more than 50, archive the oldest
    if (messageHistory[msgObj.room].length > 50) {
      const excess = messageHistory[msgObj.room].splice(
        0,
        messageHistory[msgObj.room].length - 50
      );

      if (!archiveHistory[msgObj.room]) {
        archiveHistory[msgObj.room] = [];
      }
      archiveHistory[msgObj.room].push(...excess);

      // Save archive
      saveFile(ARCHIVE_FILE, archiveHistory);
    }

    // Save current history
    saveFile(HISTORY_FILE, messageHistory);

    io.to(msgObj.room).emit("chat message", msgObj);
  });

  // Admin broadcast
  socket.on("admin broadcast", (msg) => {
    const msgObj = {
      room: "admin",
      user: "ADMIN",
      msg,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    io.emit("chat message", msgObj);
  });

  // Typing indicators
  socket.on("typing", (data) => {
    socket.to(data.room).emit("typing", data);
  });

  socket.on("stop typing", (data) => {
    socket.to(data.room).emit("stop typing", data);
  });

  // Logout
  socket.on("logout", () => {
    for (const room of socket.rooms) {
      if (room !== socket.id) socket.leave(room);
    }
    socket.emit("logged out", "You have left the room");
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

server.listen(3000, () => {
  console.log("Server running at http://localhost:3000");
});
