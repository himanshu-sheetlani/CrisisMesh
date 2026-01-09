import {
  collection,
  doc,
  setDoc,
  onSnapshot,
  addDoc,
  deleteDoc,
  query,
  where,
} from "firebase/firestore";
import { db } from "../utils/firebase";

export const deleteSignalDoc = async (docRef) => {
  try {
    await deleteDoc(docRef);
  } catch (err) {
    console.warn("Error deleting signal doc:", err);
  }
};

// -------- OFFER --------
export const publishOffer = async (peerId, data) => {
  // Ensure 'createdAt' is always attached so the listener filter works
  const payload = { 
    ...data, 
    createdAt: data.createdAt || Date.now() 
  };
  
  const offerRef = doc(db, "meshRooms", "default-room", "offers", peerId);
  await setDoc(offerRef, payload);
};

export const listenForOffers = (callback) => {
  const offersRef = collection(db, "meshRooms", "default-room", "offers");

  // 🛑 QUOTA FIX: Only listen for offers created in the last 60 seconds.
  // This prevents downloading the entire history of old offers (garbage data)
  const RECENT_THRESHOLD = Date.now() - 10000; 

  const q = query(
    offersRef,
    where("createdAt", ">", RECENT_THRESHOLD)
  );

  return onSnapshot(q, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === "added") {
        callback(change.doc.id, change.doc.data(), change.doc.ref);
      }
    });
  }, (error) => {
      console.error("Error listening for offers:", error);
  });
};

// -------- ANSWER --------
export const publishAnswer = async (targetPeerId, answer, myPeerId) => {
  // Write to the Target's answer doc
  const answerRef = doc(db, "meshRooms", "default-room", "answers", targetPeerId);
  // Include 'from' so they know which PC to verify
  await setDoc(answerRef, { answer, from: myPeerId, createdAt: Date.now() });
};

export const listenForAnswer = (myPeerId, callback) => {
  // We listen to one specific document: "answers/{myPeerId}"
  // This is efficient (1 read per update).
  const answerRef = doc(db, "meshRooms", "default-room", "answers", myPeerId);
  
  return onSnapshot(answerRef, (snapshot) => {
    if (snapshot.exists()) {
      const data = snapshot.data();
      // Only proceed if we know who sent it
      if (data.from) {
        callback(data.answer, snapshot.ref, data.from);
      }
    }
  });
};

// -------- ICE --------
export const sendICECandidate = async (targetPeerId, candidate, myPeerId) => {
  const ref = collection(db, "meshRooms", "default-room", "candidates");
  await addDoc(ref, {
    to: targetPeerId,
    from: myPeerId,
    candidate: candidate.toJSON(),
    createdAt: Date.now(),
  });
};

export const listenForICECandidates = (myPeerId, callback) => {
  const ref = collection(db, "meshRooms", "default-room", "candidates");
  
  // Filter server-side to only get candidates addressed to ME.
  // This prevents downloading candidates meant for other people.
  const q = query(
      ref, 
      where("to", "==", myPeerId)
  );

  return onSnapshot(q, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === "added") {
        const data = change.doc.data();
        // Double check client side just in case
        if (data.to === myPeerId) {
           callback(data.from, new RTCIceCandidate(data.candidate));
        }
      }
    });
  });
};