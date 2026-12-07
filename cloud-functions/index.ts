/**
 * ShiftGuard Cloud Functions Reference Implementation
 *
 * Deploy to Firebase Functions to enable server-side invitation verification
 * and role-locked account creation without exposing privileged operations
 * to the client.
 *
 * Required packages in functions/package.json:
 *   "firebase-admin": "^12.0.0"
 *   "firebase-functions": "^5.0.0"
 */

import { onCall, HttpsError } from "firebase-functions/v2/https";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

initializeApp();
const db = getFirestore();
const auth = getAuth();

export const verifyInvitation = onCall(async (request) => {
  const token = String(request.data?.token ?? "").trim().toUpperCase();
  if (!token) {
    throw new HttpsError("invalid-argument", "Invitation token is required.");
  }

  const snap = await db
    .collection("invitations")
    .where("token", "==", token)
    .limit(1)
    .get();

  if (snap.empty) {
    throw new HttpsError("not-found", "Invalid invitation code.");
  }

  const invite = snap.docs[0].data();
  if (invite.status !== "pending") {
    throw new HttpsError("failed-precondition", `Invitation is ${invite.status}.`);
  }
  if (new Date(invite.expiresAt).getTime() < Date.now()) {
    throw new HttpsError("deadline-exceeded", "Invitation has expired.");
  }

  return {
    email: invite.email,
    name: invite.name,
    role: invite.role,
    department: invite.department,
    shift: invite.shift,
  };
});

export const acceptInvitation = onCall(async (request) => {
  const token = String(request.data?.token ?? "").trim().toUpperCase();
  const name = String(request.data?.name ?? "").trim();
  const password = String(request.data?.password ?? "");

  if (!token || password.length < 8) {
    throw new HttpsError(
      "invalid-argument",
      "Valid invitation token and password (min 8 chars) are required."
    );
  }

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(
      db.collection("invitations").where("token", "==", token).limit(1)
    );

    if (snap.empty) {
      throw new HttpsError("not-found", "Invalid invitation code.");
    }

    const inviteDoc = snap.docs[0];
    const invite = inviteDoc.data();

    if (invite.status !== "pending") {
      throw new HttpsError("failed-precondition", `Invitation is ${invite.status}.`);
    }
    if (new Date(invite.expiresAt).getTime() < Date.now()) {
      throw new HttpsError("deadline-exceeded", "Invitation has expired.");
    }

    const displayName = name || invite.name;
    const userRecord = await auth.createUser({
      email: invite.email,
      password,
      displayName,
    });

    const initials = displayName
      .split(" ")
      .map((p: string) => p[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

    const profile = {
      uid: userRecord.uid,
      name: displayName,
      email: invite.email,
      role: invite.role, // Locked to supervisor-assigned role
      department: invite.department,
      shift: invite.shift,
      status: "active",
      avatarInitials: initials || "SG",
      createdAt: new Date().toISOString(),
    };

    tx.set(db.collection("users").doc(userRecord.uid), profile);
    tx.update(inviteDoc.ref, {
      status: "accepted",
      acceptedAt: new Date().toISOString(),
      acceptedUid: userRecord.uid,
    });

    return profile;
  });
});
