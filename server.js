// server.js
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

  // Join room with either ROOM_PASSWORD or ADMIN_PASSWORD
  socket.on("join room", ({ room, password }) => {
    const defaultRoom = process.env.DEFAULT_ROOM || "general";

    if (password === process.env.ROOM_PASSWORD) {
      const targetRoom = room || defaultRoom;
      socket.join(targetRoom);
      socket.emit("room joined", targetRoom);
      console.log(`User ${socket.id} joined room: ${targetRoom}`);
    } else if (password === process.env.ADMIN_PASSWORD) {
      socket.join("admin");
      socket.emit("admin joined", "Admin access granted");
      console.log(`Admin ${socket.id} connected`);
    } else {
      socket.emit("room denied", "Invalid password");
    }
  });

  // Normal chat messages (to a specific room)
  socket.on("chat message", ({ room, msg }) => {
    if (room) io.to(room).emit("chat message", msg);
  });

  // Admin broadcast to all rooms
  socket.on("admin broadcast", (msg) => {
    io.emit("chat message", `[ADMIN]: ${msg}`);
  });

  // Logout: leave all rooms except the socket's own room
  socket.on("logout", () => {
    for (const room of socket.rooms) {
      if (room !== socket.id) socket.leave(room);
    }
    socket.emit("logged out", "You have left the room");
    console.log(`User ${socket.id} logged out`);
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

server.listen(3000, () => {
  console.log("Server running at http://localhost:3000");
});
