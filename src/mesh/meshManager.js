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

let pc = null;
let dc = null;
let onMessageCb = null;
let unsubscribers = [];
let initialized = false;

// ICE queue
let pendingIceCandidates = [];
let makingOffer = false;
let receivedOffer = false;

// FIX: Track peers and messages
const peers = new Set();
const seenMessages = new Set();

const broadcast = (msg) => {
  if (!dc || dc.readyState !== "open") return;
  dc.send(JSON.stringify(msg));
};

const ICE_CONFIG = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export const initMesh = async (peerId) => {
  if (initialized) return;
  initialized = true;

  console.log(`[MESH] Init NODE ${peerId}`);
  pc = new RTCPeerConnection(ICE_CONFIG);

  // ================= ICE SEND =================
  pc.onicecandidate = (e) => {
    if (e.candidate) {
      sendICECandidate(e.candidate);
    }
  };

  // ================= ICE RECEIVE =================
  unsubscribers.push(
    // FIX: Pass "host" role so we listen to "clientIce" (where everyone sends by default)
    listenForICECandidates("host", async (candidate) => {
      if (!pc.remoteDescription) {
        pendingIceCandidates.push(candidate);
        return;
      }
      try {
        await pc.addIceCandidate(candidate);
      } catch (err) {
        console.warn("❌ ICE add failed:", err.message);
      }
    })
  );

  // const flushIceQueue = async () => {
  //   for (const ice of pendingIceCandidates) {
  //     try {
  //       await pc.addIceCandidate(ice);
  //     } catch (err) {
  //       console.warn("❌ ICE add failed:", err.message);
  //     }
  //   }
  //   pendingIceCandidates = [];
  // };

  const flushIceQueue = async () => {
    if (!pc.remoteDescription) return;

    for (const ice of pendingIceCandidates) {
      try {
        await pc.addIceCandidate(ice);
      } catch (err) {
        console.warn("❌ ICE add failed:", err.message);
      }
    }
    pendingIceCandidates = [];
  };

  // ================= DATA CHANNEL =================
  pc.ondatachannel = (e) => {
    dc = e.channel;
    dc.onopen = () => {
      console.log("🟢 DataChannel OPEN");
      peers.add(peerId);
      window.dispatchEvent(new Event("mesh-connected"));
    };
    dc.onclose = () => {
      console.log("🔴 DataChannel CLOSED");
      peers.delete(peerId);
      window.dispatchEvent(new Event("mesh-disconnected"));
    };
    dc.onmessage = (e) => {
      const msg = JSON.parse(e.data);
    
      if (seenMessages.has(msg.id)) return;
      seenMessages.add(msg.id);
    
      onMessageCb?.(msg);
    
      // 🔁 RELAY TO OTHERS
      broadcast(msg);
    };
  };

  // ================= SIGNALING =================
  unsubscribers.push(
    listenForOffers(async (remotePeerId, offerData, docRef) => {
      if (remotePeerId === peerId) return;

      // FIX: Handle both new structure (sdp) and old structure (offer)
      const offer = offerData.sdp || offerData.offer;
      const remoteSessionId = offerData.sessionId;

      if (remoteSessionId && remoteSessionId === sessionId) return;
      if (!offer) return; // Ignore malformed

      receivedOffer = true;
      const polite = peerId < remotePeerId;

      // FIX: Only rollback if we are NOT stable (have-local-offer)
      if (makingOffer || pc.signalingState !== "stable") {
        if (!polite) {
          console.warn("🚫 Ignoring offer (impolite peer)");
          return;
        }

        if (pc.signalingState !== "stable") {
             console.warn("⚠️ Rolling back (polite peer)");
             await pc.setLocalDescription({ type: "rollback" });
        }
      }

      console.log("📩 Received offer from", remotePeerId);
      try {
        await pc.setRemoteDescription(offer);
      } catch(err) {
        console.error("Failed to set remote description:", err);
        return; // Don't proceed if failed
      }
      
      // FIX 2: Cleanup immediately
      await deleteSignalDoc(docRef);
      
      await flushIceQueue();

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await publishAnswer(remotePeerId, answer);
    })
  );

  unsubscribers.push(
    listenForAnswer(peerId, async (answer, docRef) => {
      if (pc.signalingState !== "have-local-offer") return;

      console.log("📩 Received answer");
      await pc.setRemoteDescription(answer);
      
      // FIX 2: Cleanup answer
      await deleteSignalDoc(docRef);
      
      await flushIceQueue();
    })
  );

  // ================= OFFER INIT =================
  // Create data channel proactively (perfect-negotiation safe)
  dc = pc.createDataChannel("mesh");

  dc.onopen = () => {
    console.log("🟢 DataChannel OPEN (local)");
    peers.add(peerId);
    window.dispatchEvent(new Event("mesh-connected"));
  };

  dc.onclose = () => {
    console.log("🔴 DataChannel CLOSED");
    peers.delete(peerId);
    window.dispatchEvent(new Event("mesh-disconnected"));
  };

  dc.onmessage = (e) => {
    const msg = JSON.parse(e.data);
  
    if (seenMessages.has(msg.id)) return;
    seenMessages.add(msg.id);
  
    onMessageCb?.(msg);
  
    // 🔁 RELAY TO OTHERS
    broadcast(msg);
  };

  const startOfferIfNeeded = async () => {
    if (makingOffer || receivedOffer) return;
    if (pc.signalingState !== "stable") return;

    try {
      makingOffer = true;
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await publishOffer(peerId, {
        sdp: offer,
        sessionId,
        createdAt: Date.now(),
      });
      console.log("📤 Offer published");
    } finally {
      makingOffer = false;
    }
  };

  // Delay slightly so listeners attach first
  setTimeout(startOfferIfNeeded, 300);
};

export const sendMeshMessage = (msg) => {
  if (!dc || dc.readyState !== "open") {
    console.warn("❌ DataChannel not open");
    return;
  }
  
  // Ensure ID exists
  if (!msg.id) {
    msg.id = crypto.randomUUID();
  }
  
  // Add to local seen so we don't process our own loopback if that ever happens
  seenMessages.add(msg.id);
  
  dc.send(JSON.stringify(msg));
};

export const onMeshMessage = (cb) => {
  onMessageCb = cb;
};

export const cleanupMesh = () => {
  unsubscribers.forEach((u) => {
    if (typeof u === "function") {
      try {
        u();
      } catch (e) {
        console.warn("Cleanup failed", e);
      }
    }
  });
  unsubscribers = [];

  console.log("🧹 Mesh cleaned up");
};
