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
// -------- ANSWER --------
export const publishAnswer = async (targetPeerId, answer, myPeerId) => {
  // Write to the Target's answer doc (Simple signaling: 1 pending answer at a time per user)
  const answerRef = doc(db, "meshRooms", "default-room", "answers", targetPeerId);
  // Include 'from' so they know which PC to verify
  await setDoc(answerRef, { answer, from: myPeerId, createdAt: Date.now() });
};

export const listenForAnswer = (myPeerId, callback) => {
  // In this model, where everyone publishes their answer to "answers/{theirId}",
  // I need to watch ALL answers and see if they are for ME?
  // Current logic: doc(db, ..., "answers", peerId).
  // This listener only watched ONE specific doc: `myPeerId`. 
  // This implies the protocol is: "Write answer to answers/{TargetID}".
  // So if I answer YOU, I write to answers/{YourID}.
  // IF that is the case, `publishAnswer` needs to take targetPeerId.
  // Re-reading original `publishAnswer`: taking `peerId`.
  
  // Let's assume the protocol is: Write answer to answers/{TargetID}.
  // Then I just listen to answers/{MyID}.
  // AND the doc should contain who sent it.
  
  const answerRef = doc(db, "meshRooms", "default-room", "answers", myPeerId);
  return onSnapshot(answerRef, (snapshot) => {
    if (snapshot.exists()) {
      const data = snapshot.data();
      // callback(answer, ref, fromPeerId)
      // We expect 'from' field to be added by publishAnswer if strict.
      // If not present, we can't map it.
      // Let's rely on adding 'from' to publishAnswer.
      callback(data.answer, snapshot.ref, data.from);
    }
  });
};

// -------- ICE --------
// -------- ICE --------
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
  // 🚀 OPTIMIZATION: Filter server-side to valid, relevant candidates
  // Requires composite index on (to, createdAt)? Simple 'to' index is auto-created.
  const q = query(
      ref, 
      where("to", "==", myPeerId),
      // Optional: limit to recent? or rely on cleanup.
      // We will assume 'to' filtering cuts 99% of traffic.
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
