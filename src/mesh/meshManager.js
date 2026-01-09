import {
  publishOffer,
  listenForOffers,
  publishAnswer,
  listenForAnswer,
  sendICECandidate,
  listenForICECandidates,
  deleteSignalDoc,
} from "./signaling";

const sessionId = crypto.randomUUID();

// 🧩 DATA STRUCTURE
// peerId -> { pc, dc }
const peerConnections = new Map();
const seenMessages = new Set();
let onMessageCb = null;
let unsubscribers = [];
let initialized = false;
let myPeerId = null;

const ICE_CONFIG = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

// 🧩 PEER CONNECTION FACTORY (For outgoing connections)
const createPeerConnection = (remotePeerId) => {
  if (peerConnections.has(remotePeerId)) {
    return peerConnections.get(remotePeerId).pc;
  }

  console.log(`[MESH] Creating PC for ${remotePeerId}`);
  const pc = new RTCPeerConnection(ICE_CONFIG);

  pc.onicecandidate = (e) => {
    if (e.candidate) {
      sendICECandidate(remotePeerId, e.candidate, myPeerId);
    }
  };

  pc.ondatachannel = (e) => {
    const dc = e.channel;
    setupDataChannel(dc, remotePeerId);
  };

  peerConnections.set(remotePeerId, { pc, dc: null });
  return pc;
};

// HELPER: Setup DC handlers
const setupDataChannel = (dc, remotePeerId) => {
  const onOpen = () => {
    console.log(`🟢 DataChannel OPEN for ${remotePeerId}`);
    const entry = peerConnections.get(remotePeerId);
    if (entry) entry.dc = dc;
    window.dispatchEvent(new Event("mesh-connected"));
  };

  if (dc.readyState === "open") {
      onOpen();
  } else {
      dc.onopen = onOpen;
  }

  dc.onclose = () => {
    console.log(`🔴 DataChannel CLOSED for ${remotePeerId}`);
    peerConnections.delete(remotePeerId);
    window.dispatchEvent(new Event("mesh-disconnected"));
  };

  dc.onmessage = (e) => handleIncomingMessage(JSON.parse(e.data));
};

const handleIncomingMessage = (msg) => {
  // 🛑 TTL CHECK
  if (msg.ttl !== undefined && msg.ttl <= 0) {
    console.warn("Message dropped due to TTL 0", msg.id);
    return;
  }

  if (seenMessages.has(msg.id)) return;
  seenMessages.add(msg.id);

  onMessageCb?.(msg);

  // 🔁 RELAY TO OTHERS (Decrement TTL)
  broadcast({
    ...msg,
    ttl: msg.ttl ? msg.ttl - 1 : undefined,
  });
};

const broadcast = (msg) => {
  let count = 0;
  for (const { dc } of peerConnections.values()) {
    if (dc?.readyState === "open") {
      dc.send(JSON.stringify(msg));
      count++;
    }
  }
  console.log(`[MESH] Broadcasted message ${msg.id} to ${count} peers.`);
};

// 🧩 PUBLIC OFFER LOGIC (The "Doorbell")
let publicPC = null;
let publicDC = null;
let isCreatingOffer = false;

const createPublicOffer = async () => {
    // 🛑 1. THROTTLE CHECK
    if (isCreatingOffer) return;
    isCreatingOffer = true;

    try {
        console.log("[MESH] Creating Public Offer (Doorbell)...");
        
        const pc = new RTCPeerConnection(ICE_CONFIG);
        publicPC = pc;
        
        // Create the data channel so we are ready when they answer
        const dc = pc.createDataChannel("mesh");
        publicDC = dc;

        // 🛑 IMPORTANT: Buffer ICE candidates!
        // We don't know who is connecting yet, so we can't send them.
        // We store them here and send them in 'listenForAnswer' once we know the ID.
        pc.iceBuffer = [];
        pc.onicecandidate = (e) => {
            if (e.candidate) {
                pc.iceBuffer.push(e.candidate);
            }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        
        await publishOffer(myPeerId, {
            sdp: offer,
            sessionId,
            createdAt: Date.now()
        });
    } catch (err) {
        console.error("Error creating public offer:", err);
    } finally {
        // 🛑 2. RESET FLAG AFTER 2 SECONDS
        setTimeout(() => {
            isCreatingOffer = false;
        }, 2000);
    }
};

const broadcastOffer = async () => {
   await createPublicOffer();
};

export const initMesh = async (peerId) => {
  if (initialized) return;
  initialized = true;
  myPeerId = peerId;

  console.log(`[MESH] Init NODE ${peerId}`);

  // 🛠️ DEBUG: Periodic status check
  setInterval(() => {
     const peers = Array.from(peerConnections.keys());
     console.log(`[MESH STATUS] Connected to ${peers.length} peers:`, peers);
  }, 10000);

  // ================= ICE RECEIVE =================
  unsubscribers.push(
    listenForICECandidates(peerId, async (fromPeerId, candidate) => {
      const entry = peerConnections.get(fromPeerId);
      if (entry?.pc) {
          try {
            await entry.pc.addIceCandidate(candidate);
          } catch (err) {
            console.warn("❌ ICE add failed:", err.message);
          }
      }
    })
  );

  // ================= SIGNALING (OFFER) =================
  unsubscribers.push(
    listenForOffers(async (remotePeerId, offerData, docRef) => {
      if (remotePeerId === peerId) return;

      // 🛑 BUG FIX: THE MIRROR BREAKER (Smaller ID connects to Larger ID)
      if (peerId > remotePeerId) {
          return;
      }

      const offer = offerData.sdp || offerData.offer;
      const remoteSessionId = offerData.sessionId;

      if (remoteSessionId && remoteSessionId === sessionId) return;
      if (!offer) return;

      if (peerConnections.has(remotePeerId)) {
          const existing = peerConnections.get(remotePeerId);
          if (existing.pc.connectionState === 'connected' || existing.pc.connectionState === 'connecting') {
              return;
          }
      }

      console.log("📩 Received offer from", remotePeerId);
      
      let pc;
      let entry = peerConnections.get(remotePeerId);
      
      if (!entry) {
        pc = createPeerConnection(remotePeerId); // Creates PC & Sets ICE handler
      } else {
        pc = entry.pc;
      }

      try {
        await pc.setRemoteDescription(offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        
        await deleteSignalDoc(docRef);
        await publishAnswer(remotePeerId, answer, peerId);
      } catch (err) {
        console.error("Failed to handle offer:", err);
      }
    })
  );

  // ================= SIGNALING (ANSWER) =================
  unsubscribers.push(
    listenForAnswer(peerId, async (answer, docRef, fromPeerId) => {
      if (!fromPeerId) return;

      console.log("📩 Received answer from", fromPeerId);

      // Check if this answer matches our Public Doorbell
      if (publicPC && publicPC.signalingState === "have-local-offer") {
          console.log("🔔 Answer matched PUBLIC offer. Adopting PC for:", fromPeerId);
          
          try {
              await publicPC.setRemoteDescription(answer);
              
              // 1. Move Validated PC to Map
              setupDataChannel(publicDC, fromPeerId);
              peerConnections.set(fromPeerId, { pc: publicPC, dc: publicDC });
              
              // 2. Flush Buffered ICE Candidates (Crucial Step!)
              if (publicPC.iceBuffer) {
                  publicPC.iceBuffer.forEach(c => sendICECandidate(fromPeerId, c, myPeerId));
                  publicPC.iceBuffer = [];
              }

              // 3. Setup Real ICE Handler for future candidates
              publicPC.onicecandidate = (e) => {
                  if (e.candidate) sendICECandidate(fromPeerId, e.candidate, myPeerId);
              };

              // 4. Reset Doorbell
              publicPC = null;
              publicDC = null;
              await deleteSignalDoc(docRef);
              createPublicOffer(); // Re-open the door
              
              return;
          } catch (err) {
              console.error("Failed to adopt public PC:", err);
          }
      }

      // Handle targeted answers (standard flow)
      const entry = peerConnections.get(fromPeerId);
      if (entry?.pc) {
          try {
            await entry.pc.setRemoteDescription(answer);
            await deleteSignalDoc(docRef);
          } catch(err) {
            console.error("Failed to set remote answer:", err);
          }
      }
    })
  );

  // Start the loop
  broadcastOffer();
};

export const sendMeshMessage = (msg) => {
  if (!msg.id) msg.id = crypto.randomUUID();
  seenMessages.add(msg.id);
  broadcast(msg);
};

export const onMeshMessage = (cb) => {
  onMessageCb = cb;
};

export const cleanupMesh = () => {
  unsubscribers.forEach((u) => u());
  unsubscribers = [];
  for (const { pc } of peerConnections.values()) {
      pc.close();
  }
  peerConnections.clear();
  console.log("🧹 Mesh cleaned up");
};