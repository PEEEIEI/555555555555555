const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.static(path.join(__dirname, "public")));

const queue = new Set();

function tryMatch() {
  if (queue.size < 2) return;
  const [a, b] = [...queue].slice(0, 2);
  queue.delete(a);
  queue.delete(b);

  const roomId = `room-${a.id}-${b.id}-${Date.now()}`;
  a.join(roomId);
  b.join(roomId);

  a.data.roomId = roomId;
  b.data.roomId = roomId;
  a.data.partner = b.id;
  b.data.partner = a.id;

  // ส่งข้อมูลโปรไฟล์คู่คุยกลับไป
  a.emit("matched", { roomId, partner: b.data.profile });
  b.emit("matched", { roomId, partner: a.data.profile });
}

io.on("connection", (socket) => {
  socket.data.roomId = null;
  socket.data.partner = null;
  socket.data.profile = { name: "ไม่ระบุ", avatar: "👤" };

  socket.on("set_profile", (profile) => {
    socket.data.profile = profile;
  });

  socket.on("find", () => {
    if (socket.data.roomId) return;
    queue.add(socket);
    socket.emit("waiting");
    tryMatch();
  });

  socket.on("next", () => {
    if (socket.data.roomId) {
      const partnerId = socket.data.partner;
      const partner = io.sockets.sockets.get(partnerId);
      io.to(socket.data.roomId).emit("partner_left");
      socket.leave(socket.data.roomId);
      if (partner) {
        partner.leave(partner.data.roomId);
        partner.data.roomId = null;
        partner.data.partner = null;
      }
      socket.data.roomId = null;
      socket.data.partner = null;
    }
    queue.add(socket);
    socket.emit("waiting");
    tryMatch();
  });

  socket.on("message", (text) => {
    if (!socket.data.roomId) return;
    io.to(socket.data.roomId).emit("message", {
      id: socket.id,
      text,
      ts: Date.now(),
    });
  });

  socket.on("typing", (isTyping) => {
    if (!socket.data.roomId) return;
    socket.to(socket.data.roomId).emit("typing", { id: socket.id, isTyping });
  });

  socket.on("disconnect", () => {
    if (queue.has(socket)) queue.delete(socket);
    if (socket.data.roomId) {
      socket.to(socket.data.roomId).emit("partner_left");
      const partnerId = socket.data.partner;
      const partner = partnerId && io.sockets.sockets.get(partnerId);
      if (partner) {
        partner.leave(partner.data.roomId);
        partner.data.roomId = null;
        partner.data.partner = null;
      }
    }
  });
});

server.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});

socket.on('matched', ({ partner }) => {
  setStatus('เจอคู่คุยแล้ว! ✨');
  document.getElementById('partnerName').textContent = partner.name;
  document.getElementById('partnerAvatar').textContent = partner.avatar;
  glowPing();
});

saveProfile.onclick = ()=>{
  const name = nameInput.value.trim() || 'ฉัน';
  const avatar = avatarInput.value;
  myName.textContent = name;
  myAvatar.textContent = avatar;
  profileModal.style.display='none';
  socket.emit('set_profile', {name, avatar}); // ส่งไป server
};

function escapeHtml(str){
  return str.replace(/[&<>"] /g, s=> ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',' ':'&nbsp;'}[s] || s))
            .replace(/\"/g,'&quot;');
};

profileModal.onclick = (e) => {
  if(e.target === profileModal) profileModal.style.display = 'none';
};
