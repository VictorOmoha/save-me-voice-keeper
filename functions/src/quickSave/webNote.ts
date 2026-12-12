import {createHash} from "node:crypto";
import {FieldValue} from "firebase-admin/firestore";
import * as admin from "firebase-admin";
import * as functions from "firebase-functions";
import {verifyAuth} from "../common/auth";
import {withCors} from "../common/http";
import {assertStringCap, assertUtf8Bytes, enforceAbuseControls, sendAbuseError, SERVICE_CAPS, SERVICE_QUOTAS} from "../common/abuseControl";
import {assertEntryAdmission, EntitlementError, readUserEntitlements, sendEntitlementError} from "../entitlements/entitlements";

const categories = new Set(["Personal", "Health", "Finance", "Contacts", "Documents"]);

export function parseWebNote(body: Record<string, unknown>) {
  assertUtf8Bytes(body, SERVICE_CAPS.requestBytes);
  const {title, content, category, requestId} = body;
  assertStringCap(title, 200, "title");
  assertStringCap(content, 5000, "content");
  if (typeof title !== "string" || !title.trim() || typeof content !== "string" ||
      typeof category !== "string" || !categories.has(category) ||
      typeof requestId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
    throw new EntitlementError("INVALID_ARGUMENT", "Check the note title, details and collection.", 400);
  }
  return {title: title.trim(), content: content.trim(), category, requestId};
}

// A retry after a lost response returns the same receipt, even at the plan limit.
// While older clients write and delete directly, reconcile the bounded Free count
// in the same transaction as the reservation. Paid plans need no collection scan.
export async function storeWebNote(uid: string, note: ReturnType<typeof parseWebNote>, db: admin.firestore.Firestore) {
  const id = createHash("sha256").update(JSON.stringify([uid, note.requestId])).digest("hex");
  const entries = db.collection("entries");
  const ref = entries.doc(id);
  const {title, category, content} = note;
  await db.runTransaction(async tx => {
    const deletion = await tx.get(db.collection("account_deletions").doc(uid));
    if (deletion.exists) throw new EntitlementError("ENTITLEMENT_REQUIRED", "Account unavailable.", 403);
    const prior = await tx.get(ref);
    if (prior.exists) {
      const data = prior.data();
      if (data?.user_id !== uid || data.title !== title || data.fields?.content !== content || data.fields?.category !== category) {
        throw new EntitlementError("INVALID_ARGUMENT", "This note has already changed.", 409);
      }
      return;
    }
    const plan = await readUserEntitlements(uid, db, tx);
    const now = FieldValue.serverTimestamp();
    if (plan.entryLimit !== null) {
      const usage = db.collection("entitlement_usage").doc(uid);
      await tx.get(usage);
      const current = await tx.get(entries.where("user_id", "==", uid).limit(plan.entryLimit).select());
      assertEntryAdmission(plan, current.size);
      tx.set(usage, {user_id: uid, entries: current.size + 1, updated_at: now}, {merge: true});
    }
    tx.create(ref, {
      user_id: uid, title, category, fields: {category, content},
      field_definitions: [{id: "content", name: "Content", type: "textarea"}],
      source: "web_note", processed: false, created_at: now, updated_at: now,
    });
  });
  return {id, category};
}

// The browser extension keeps its own scoped, paid quickSave endpoint.
export const saveWebNote = functions.https.onRequest(withCors(async (req, res) => {
  if (req.method !== "POST") { res.status(405).json({error: "POST required"}); return; }
  const user = await verifyAuth(req);
  if (!user) { res.status(401).json({error: "Sign in to save a note."}); return; }
  try {
    const note = parseWebNote(req.body ?? {});
    await enforceAbuseControls({endpoint: "saveWebNote", user, req, policies: SERVICE_QUOTAS.quickSave});
    const receipt = await storeWebNote(user.uid, note, admin.firestore());
    res.json({success: true, ...receipt});
  } catch (error) {
    if (sendAbuseError(res, error) || sendEntitlementError(res, error)) return;
    throw error;
  }
}));
