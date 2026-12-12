import * as admin from "firebase-admin";
import {randomUUID} from "node:crypto";
import {assertEmulatorOnly} from "./emulator-guard";
import {storeWebNote} from "../../functions/src/quickSave/webNote";

let db: admin.firestore.Firestore;
const note = {requestId: randomUUID(), title: "Weekend", category: "Personal", content: "Find the train times"};
beforeAll(() => {
  assertEmulatorOnly({projectId: "demo-saveme"});
  if (!admin.apps.length) admin.initializeApp({projectId: "demo-saveme"});
  db = admin.firestore();
});
afterAll(async () => { await Promise.all(admin.apps.map(app => app?.delete())); });

it("deduplicates retries for the same account and keeps accounts independent", async () => {
  const first = randomUUID(), second = randomUUID();
  const [receipt, retry] = await Promise.all([storeWebNote(first, note, db), storeWebNote(first, note, db)]);
  expect(retry).toEqual(receipt);
  expect(await storeWebNote(second, note, db)).not.toEqual(receipt);
  const saved = await db.collection("entries").where("user_id", "==", first).get();
  expect(saved.size).toBe(1);
  expect(saved.docs[0].data()).toMatchObject({user_id: first, fields: {category: "Personal", content: note.content}});
  await expect(storeWebNote(first, {...note, title: "Different note"}, db)).rejects.toMatchObject({status: 409});
});

it("honors existing web entries and reclaims quota after a delete", async () => {
  const uid = randomUUID();
  const batch = db.batch();
  const entries = db.collection("entries");
  const existing = Array.from({length: 49}, () => entries.doc());
  existing.forEach(ref => batch.create(ref, {user_id: uid}));
  await batch.commit();
  const receipt = await storeWebNote(uid, note, db);
  expect(await storeWebNote(uid, note, db)).toEqual(receipt);
  const next = {...note, requestId: randomUUID()};
  await expect(storeWebNote(uid, next, db)).rejects.toMatchObject({code: "ENTRY_QUOTA_EXCEEDED"});
  await existing[0].delete();
  await storeWebNote(uid, next, db);
  expect((await entries.where("user_id", "==", uid).get()).size).toBe(50);
});

it("refuses unknown plans and accounts being deleted", async () => {
  const uid = randomUUID();
  await db.collection("billing_entitlements").doc(uid).set({plan: "unrecognized"});
  await expect(storeWebNote(uid, note, db)).rejects.toMatchObject({code: "ENTITLEMENT_UNKNOWN_PLAN"});
  const closing = randomUUID();
  await db.collection("account_deletions").doc(closing).set({status: "pending"});
  await expect(storeWebNote(closing, note, db)).rejects.toMatchObject({status: 403});
});
