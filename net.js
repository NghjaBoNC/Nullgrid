// ==========================================
// P2P MULTIPLAYER ENGINE (PEERJS WEBRTC)
// ==========================================
const NET_COLORS = ['#00f3ff', '#39ff14', '#ffae00', '#bf5af2'];

const NET = {
  isMultiMode: false,
  isHost: false,
  peer: null,
  myId: null,
  myName: 'P1',
  myColor: NET_COLORS[0],
  roomCode: '',
  hostConn: null,
  conns: {},      // Host giữ kết nối tới các Client
  peers: {},      // Danh sách người chơi { id, name, color, x, y, hp, maxHp, downed, reviveProg, ready, weapons }
  handlers: {},   // Callback gắn từ game.js & shop.js
  syncAccum: 0,

  isActive() {
    return this.isMultiMode && Object.keys(this.peers).length > 1;
  },

  on(type, fn) {
    this.handlers[type] = fn;
  },

  emitLocal(type, payload, fromId) {
    if (this.handlers[type]) this.handlers[type](payload, fromId);
  },

  sendToHost(type, payload) {
    if (this.isHost) {
      this.emitLocal(type, payload, this.myId);
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send({ type, payload });
    }
  },

  broadcast(type, payload, exceptId = null) {
    if (!this.isHost) return;
    for (const id in this.conns) {
      if (id !== exceptId && this.conns[id].open) {
        this.conns[id].send({ type, payload });
      }
    }
  },

  cleanup() {
    if (this.peer) { try { this.peer.destroy(); } catch (e) {} }
    this.peer = null;
    this.hostConn = null;
    this.conns = {};
    this.peers = {};
    this.isHost = false;
    this.roomCode = '';
    document.getElementById('roomCodeBox').textContent = 'MÃ: ----';
    document.getElementById('copyCodeBtn').classList.add('hidden');
    this.renderLobby();
  },

  hostRoom() {
    this.cleanup();
    this.isHost = true;
    this.roomCode = String(Math.floor(1000 + Math.random() * 9000));
    const peerId = 'nullgrid-' + this.roomCode;
    const statusEl = document.getElementById('lobbyStatus');
    statusEl.textContent = 'Đang khởi tạo máy chủ P2P...';

    this.peer = new Peer(peerId);
    this.peer.on('open', id => {
      this.myId = id;
      this.myName = 'P1 (Host)';
      this.myColor = NET_COLORS[0];
      this.peers[id] = { id, name: this.myName, color: this.myColor, x: 800, y: 800, hp: 100, maxHp: 100, downed: false, reviveProg: 0, ready: false, weapons: [] };
      document.getElementById('roomCodeBox').textContent = 'MÃ: ' + this.roomCode;
      document.getElementById('copyCodeBtn').classList.remove('hidden');
      statusEl.textContent = 'Phòng đã mở! Đưa mã 4 số cho đồng đội nhập.';
      this.renderLobby();
    });

    this.peer.on('connection', conn => {
      if (Object.keys(this.peers).length >= 4) { conn.close(); return; }
      conn.on('open', () => {
        const idx = Object.keys(this.peers).length;
        const pName = 'P' + (idx + 1);
        const pColor = NET_COLORS[idx % NET_COLORS.length];
        this.conns[conn.peer] = conn;
        this.peers[conn.peer] = { id: conn.peer, name: pName, color: pColor, x: 800, y: 800, hp: 100, maxHp: 100, downed: false, reviveProg: 0, ready: false, weapons: [] };
        conn.send({ type: 'welcome', payload: { id: conn.peer, name: pName, color: pColor, peers: this.peers } });
        this.broadcast('roster', this.peers, conn.peer);
        this.renderLobby();
      });

      conn.on('data', msg => {
        if (!msg || !msg.type) return;
        this.emitLocal(msg.type, msg.payload, conn.peer);
      });

      conn.on('close', () => {
        delete this.conns[conn.peer];
        delete this.peers[conn.peer];
        this.broadcast('roster', this.peers);
        this.renderLobby();
      });
    });

    this.peer.on('error', err => {
      statusEl.textContent = 'Lỗi mạng P2P: ' + err.type;
    });
  },

  joinRoom(code) {
    const clean = String(code || '').trim();
    if (clean.length !== 4) {
      document.getElementById('lobbyStatus').textContent = 'Nhập đủ 4 chữ số mã phòng!';
      return;
    }
    this.cleanup();
    this.isHost = false;
    this.roomCode = clean;
    const statusEl = document.getElementById('lobbyStatus');
    statusEl.textContent = 'Đang kết nối tới phòng ' + clean + '...';

    this.peer = new Peer();
    this.peer.on('open', id => {
      this.myId = id;
      const conn = this.peer.connect('nullgrid-' + clean, { reliable: true });
      this.hostConn = conn;

      conn.on('open', () => {
        statusEl.textContent = 'Đã vào phòng ' + clean + '! Chờ Host khởi chạy...';
        document.getElementById('startBtn').textContent = 'CHỜ HOST BẮT ĐẦU...';
      });

      conn.on('data', msg => {
        if (!msg || !msg.type) return;
        if (msg.type === 'welcome') {
          this.myName = msg.payload.name;
          this.myColor = msg.payload.color;
          this.peers = msg.payload.peers;
          this.renderLobby();
        } else if (msg.type === 'roster') {
          this.peers = msg.payload;
          this.renderLobby();
        } else {
          this.emitLocal(msg.type, msg.payload, 'host');
        }
      });

      conn.on('close', () => {
        statusEl.textContent = 'Mất kết nối với Host!';
        document.getElementById('startBtn').textContent = 'KHỞI CHẠY HỆ THỐNG';
      });
    });

    this.peer.on('error', () => {
      statusEl.textContent = 'Không tìm thấy phòng ' + clean + '!';
    });
  },

  renderLobby() {
    const box = document.getElementById('lobbyPlayers');
    const hudNet = document.getElementById('hudNet');
    if (!box) return;
    box.innerHTML = '';
    const list = Object.values(this.peers);
    list.forEach(p => {
      const chip = document.createElement('span');
      chip.className = 'player-chip';
      chip.style.borderColor = p.color;
      chip.style.color = p.color;
      chip.textContent = `● ${p.name}`;
      box.appendChild(chip);
    });
    if (hudNet) {
      hudNet.classList.toggle('hidden', list.length <= 1);
      hudNet.textContent = `TEAM: ${list.length}P`;
    }
  }
};

// Gắn sự kiện UI Sảnh Multi & Bảng Công thức Fusion
window.addEventListener('DOMContentLoaded', () => {
  const soloBtn = document.getElementById('modeSoloBtn');
  const multiBtn = document.getElementById('modeMultiBtn');
  const lobby = document.getElementById('multiLobby');

  soloBtn.onclick = () => {
    NET.isMultiMode = false;
    NET.cleanup();
    soloBtn.classList.add('active');
    multiBtn.classList.remove('active');
    lobby.classList.add('hidden');
    document.getElementById('startBtn').textContent = 'KHỞI CHẠY HỆ THỐNG';
  };

  multiBtn.onclick = () => {
    NET.isMultiMode = true;
    multiBtn.classList.add('active');
    soloBtn.classList.remove('active');
    lobby.classList.remove('hidden');
  };

  document.getElementById('hostRoomBtn').onclick = () => NET.hostRoom();
  document.getElementById('joinRoomBtn').onclick = () => NET.joinRoom(document.getElementById('joinCodeInput').value);
  document.getElementById('copyCodeBtn').onclick = () => {
    if (navigator.clipboard) navigator.clipboard.writeText(NET.roomCode);
    document.getElementById('lobbyStatus').textContent = 'Đã copy mã phòng: ' + NET.roomCode;
  };

  document.getElementById('openGuideBtn').onclick = () => document.getElementById('guideModal').classList.remove('hidden');
  document.getElementById('closeGuideBtn').onclick = () => document.getElementById('guideModal').classList.add('hidden');
});
