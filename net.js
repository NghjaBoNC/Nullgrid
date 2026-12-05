const NET = (() => {
  const COLORS = ['#00f3ff', '#39ff14', '#ffae00', '#ff00aa'];
  const ICE_CFG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' },
      { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
      { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' }
    ]
  };

  let peer = null, conns = {}, handlers = {}, hbTimer = null, reconnTimer = null, reconnTries = 0;

  const api = {
    isHost: false, myId: null, myColor: '#00f3ff', roomCode: '',
    peers: {}, syncAccum: 0, ping: 0,
    isActive() { return !!peer && Object.keys(api.peers).length > 0; },
    on(type, fn) { handlers[type] = fn; },
    broadcast(type, data) {
      const payload = { type, data };
      for (const id in conns) {
        const c = conns[id];
        if (!c || !c.open) continue;
        if (c.dataChannel && c.dataChannel.bufferedAmount > 65536) continue;
        try { c.send(payload); } catch (_) {}
      }
    },
    sendToHost(type, data) {
      const hostConn = Object.values(conns)[0];
      if (!hostConn || !hostConn.open) return;
      if (hostConn.dataChannel && hostConn.dataChannel.bufferedAmount > 65536) return;
      try { hostConn.send({ type, data }); } catch (_) {}
    },
    leave() {
      clearInterval(hbTimer); clearTimeout(reconnTimer);
      for (const id in conns) { try { conns[id].close(); } catch (_) {} }
      conns = {}; api.peers = {}; api.isHost = false; api.myId = null; api.roomCode = '';
      if (peer) { try { peer.destroy(); } catch (_) {} peer = null; }
      updateLobbyUI();
    }
  };

  function setStatus(txt, color = '#9ab0d6') {
    const el = document.getElementById('lobbyStatus');
    if (el) { el.textContent = txt; el.style.color = color; }
  }

  function updateLobbyUI() {
    const box = document.getElementById('lobbyPlayers');
    const hudNet = document.getElementById('hudNet');
    const list = Object.values(api.peers);
    if (box) {
      box.innerHTML = list.map(p =>
        `<span class="player-chip" style="border-color:${p.color};color:${p.color}">${p.name}</span>`
      ).join('');
    }
    if (hudNet) {
      if (list.length > 0) {
        hudNet.classList.remove('hidden');
        hudNet.textContent = api.isHost ? `TEAM: ${list.length}P` : `TEAM: ${list.length}P • ${api.ping}ms`;
      } else hudNet.classList.add('hidden');
    }
  }

  function bindConnEvents(conn) {
    conn.on('data', msg => {
      if (!msg || !msg.type) return;
      if (msg.type === '_ping') { try { conn.send({ type: '_pong', t: msg.t }); } catch (_) {} return; }
      if (msg.type === '_pong') { api.ping = Math.max(1, Date.now() - msg.t); updateLobbyUI(); return; }
      if (msg.type === '_welcome') {
        api.peers = msg.peers || {};
        if (msg.yourColor) api.myColor = msg.yourColor;
        updateLobbyUI(); return;
      }
      if (msg.type === '_hello' && api.isHost && api.peers[conn.peer]) {
        if (msg.name) api.peers[conn.peer].name = String(msg.name).trim().slice(0, 12) || api.peers[conn.peer].name;
        if (msg.ship) api.peers[conn.peer].ship = msg.ship;
        api.broadcast('_peers', { peers: api.peers }); updateLobbyUI(); return;
      }
      if (msg.type === '_peers') { api.peers = msg.peers || {}; updateLobbyUI(); return; }
      if (handlers[msg.type]) handlers[msg.type](msg.data, conn.peer);
    });

    conn.on('close', () => {
      delete conns[conn.peer];
      if (api.isHost) {
        delete api.peers[conn.peer];
        api.broadcast('_peers', { peers: api.peers });
        updateLobbyUI();
      } else if (api.roomCode) {
        setStatus('Mất tín hiệu với Host, đang tự kết nối lại...', '#ffae00');
        scheduleClientReconnect();
      }
    });
  }

  function startHeartbeat() {
    clearInterval(hbTimer);
    hbTimer = setInterval(() => {
      if (peer && peer.disconnected && !peer.destroyed) {
        try { peer.reconnect(); } catch (_) {}
      }
      for (const id in conns) {
        if (conns[id] && conns[id].open) {
          try { conns[id].send({ type: '_ping', t: Date.now() }); } catch (_) {}
        }
      }
    }, 2500);
  }

  function scheduleClientReconnect() {
    clearTimeout(reconnTimer);
    if (api.isHost || !api.roomCode || !peer || peer.destroyed) return;
    if (reconnTries >= 8) { setStatus('Không thể khôi phục kết nối tới phòng.', '#ff2a55'); return; }
    reconnTries++;
    reconnTimer = setTimeout(() => {
      if (!peer || peer.destroyed) return;
      if (peer.disconnected) { try { peer.reconnect(); } catch (_) {} }
      const conn = peer.connect('nullgrid-' + api.roomCode, { reliable: true });
      conn.on('open', () => {
        reconnTries = 0; conns = { [conn.peer]: conn };
        bindConnEvents(conn);
        setStatus(`Đã khôi phục kết nối phòng ${api.roomCode}!`, '#39ff14');
      });
      conn.on('error', () => scheduleClientReconnect());
    }, 1800);
  }

  function hostRoom() {
    api.leave();
    const code = String(Math.floor(1000 + Math.random() * 9000));
    api.isHost = true; api.roomCode = code; api.myColor = COLORS[0];
    document.getElementById('roomCodeBox').textContent = `MÃ: ${code}`;
    document.getElementById('copyCodeBtn').classList.remove('hidden');
    setStatus('Đang khởi tạo phòng P2P...', '#00f3ff');

    peer = new Peer('nullgrid-' + code, { config: ICE_CFG });
    peer.on('open', id => {
      api.myId = id;
      const _pName = (typeof getPilotName === 'function') ? getPilotName() : 'P1';
      const _pShip = (typeof getSelectedShipId === 'function') ? getSelectedShipId() : 'viper';
      api.peers[id] = { id, name: _pName, ship: _pShip, color: COLORS[0], x: 800, y: 800, vx: 0, vy: 0, hp: 100, maxHp: 100, downed: false, reviveProg: 0, ready: false };
      setStatus(`Phòng ${code} sẵn sàng! Gửi mã cho đồng đội.`, '#39ff14');
      updateLobbyUI(); startHeartbeat();
    });
    peer.on('connection', conn => {
      if (Object.keys(api.peers).length >= 4) { conn.close(); return; }
      conn.on('open', () => {
        const idx = Object.keys(api.peers).length;
        const col = COLORS[idx % COLORS.length];
        conns[conn.peer] = conn;
        api.peers[conn.peer] = { id: conn.peer, name: `P${idx + 1}`, color: col, x: 800, y: 800, vx: 0, vy: 0, hp: 100, maxHp: 100, downed: false, reviveProg: 0, ready: false };
        bindConnEvents(conn);
        conn.send({ type: '_welcome', peers: api.peers, yourColor: col });
        api.broadcast('_peers', { peers: api.peers });
        setStatus(`Có ${Object.keys(api.peers).length}/4 người trong phòng.`, '#39ff14');
        updateLobbyUI();
      });
    });
    peer.on('disconnected', () => { if (peer && !peer.destroyed) try { peer.reconnect(); } catch (_) {} });
    peer.on('error', err => setStatus(`Lỗi mạng: ${err.type}`, '#ff2a55'));
  }

  function joinRoom() {
    const code = (document.getElementById('joinCodeInput').value || '').trim();
    if (code.length !== 4) { setStatus('Nhập đủ 4 số mã phòng!', '#ffae00'); return; }
    api.leave();
    api.isHost = false; api.roomCode = code; reconnTries = 0;
    setStatus(`Đang kết nối tới phòng ${code}...`, '#00f3ff');

    peer = new Peer(undefined, { config: ICE_CFG });
    peer.on('open', id => {
      api.myId = id;
      const conn = peer.connect('nullgrid-' + code, { reliable: true });
      conn.on('open', () => {
        conns[conn.peer] = conn;
        bindConnEvents(conn);
        const _cName = (typeof getPilotName === 'function') ? getPilotName() : 'PLAYER';
        const _cShip = (typeof getSelectedShipId === 'function') ? getSelectedShipId() : 'viper';
        try { conn.send({ type: '_hello', name: _cName, ship: _cShip }); } catch (_) {}
        setStatus(`Đã vào phòng ${code}! Chờ Host bắt đầu...`, '#39ff14');
        startHeartbeat();
      });
      conn.on('error', () => scheduleClientReconnect());
    });
    peer.on('disconnected', () => { if (peer && !peer.destroyed) try { peer.reconnect(); } catch (_) {} });
    peer.on('error', err => { setStatus(`Lỗi kết nối (${err.type}), thử lại...`, '#ffae00'); scheduleClientReconnect(); });
  }

  window.addEventListener('DOMContentLoaded', () => {
    const soloBtn = document.getElementById('modeSoloBtn');
    const multiBtn = document.getElementById('modeMultiBtn');
    const lobby = document.getElementById('multiLobby');
    if (soloBtn && multiBtn && lobby) {
      soloBtn.onclick = () => { soloBtn.classList.add('active'); multiBtn.classList.remove('active'); lobby.classList.add('hidden'); api.leave(); };
      multiBtn.onclick = () => { multiBtn.classList.add('active'); soloBtn.classList.remove('active'); lobby.classList.remove('hidden'); };
    }
    const hBtn = document.getElementById('hostRoomBtn');
    const jBtn = document.getElementById('joinRoomBtn');
    const cBtn = document.getElementById('copyCodeBtn');
    if (hBtn) hBtn.onclick = hostRoom;
    if (jBtn) jBtn.onclick = joinRoom;
    if (cBtn) cBtn.onclick = () => {
      if (!api.roomCode) return;
      navigator.clipboard?.writeText(api.roomCode);
      cBtn.textContent = 'ĐÃ COPY ✓';
      setTimeout(() => { cBtn.textContent = 'COPY'; }, 1200);
    };
  });

  return api;
})();
