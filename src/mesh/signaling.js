import {
  collection,
  doc,
  setDoc,
  onSnapshot,
  addDoc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../../firebase";

export const deleteSignalDoc = async (docRef) => {
  try {
    await deleteDoc(docRef);
  } catch (err) {
    console.warn("Error deleting signal doc:", err);
  }
};

// -------- OFFER --------
export const publishOffer = async (peerId, data) => {
  const offerRef = doc(db, "meshRooms", "default-room", "offers", peerId);
  await setDoc(offerRef, data);
};

export const listenForOffers = (callback) => {
  const offersRef = collection(db, "meshRooms", "default-room", "offers");
  return onSnapshot(offersRef, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === "added") {
        callback(change.doc.id, change.doc.data(), change.doc.ref);
      }
    });
  });
};

// -------- ANSWER --------
export const publishAnswer = async (peerId, answer) => {
  const answerRef = doc(db, "meshRooms", "default-room", "answers", peerId);
  await setDoc(answerRef, { answer, createdAt: Date.now() });
};

export const listenForAnswer = (peerId, callback) => {
  const answerRef = doc(db, "meshRooms", "default-room", "answers", peerId);
  return onSnapshot(answerRef, (snapshot) => {
    if (snapshot.exists()) {
      callback(snapshot.data().answer, snapshot.ref);
    }
  });
};

// -------- ICE --------
export const sendICECandidate = async (candidate, role) => {
  const ref = collection(
    db,
    "meshRooms",
    "default-room",
    role === "host" ? "hostIce" : "clientIce"
  );

  await addDoc(ref, {
    candidate: candidate.toJSON(), // ✅ serialize
    createdAt: Date.now(),
  });
};

export const listenForICECandidates = (role, callback) => {
  const ref = collection(
    db,
    "meshRooms",
    "default-room",
    role === "host" ? "clientIce" : "hostIce"
  );

  return onSnapshot(ref, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      const data = change.doc.data();
      callback(new RTCIceCandidate(data.candidate)); // ✅ reconstruct
    });
  });
};
