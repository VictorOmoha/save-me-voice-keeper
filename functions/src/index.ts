import * as admin from "firebase-admin";

export {
  sharedMemoryAgentStatus,
  sharedMemoryCreateAgentKey,
  sharedMemoryRevokeAgentKey,
  sharedMemoryCreate,
  sharedMemorySearch,
  sharedMemoryGet,
  sharedMemoryList,
  sharedMemoryUpdate,
  sharedMemoryBatchCreate,
} from "./sharedMemory/functions";

export {
  transcribeAudio,
  elevenlabsTts,
  googleCloudTts,
  minimaxTts,
  demoTts,
} from "./audio/functions";

export {
  createCheckout,
  customerPortal,
  stripeWebhook,
} from "./billing/functions";

export {saveWebNote} from "./quickSave/webNote";

export {
  quickSave,
} from "./quickSave/functions";

export {
  storageUploadAdmission,
} from "./entitlements/functions";

export {
  extensionPairingCode,
  extensionPair,
  extensionRefresh,
  extensionRevoke,
  extensionRevokeAll,
} from "./extensionAuth/functions";

export {
  enhanceBrainDump,
  processEntryDeep,
  analyzePatterns,
  novaInsights,
} from "./entryIntelligence/functions";
export {checkReminders, reminderDeliveryStatus} from './reminders/functions';
export {novaAgent, novaAgentCreated, novaAgentScheduler} from './autonomy/functions';
export {novaConnections} from './connections/functions';

export {
  voiceAgent,
} from "./voiceAgent/functions";
export {voiceRealtimeSession, voiceRealtimeTool, voiceRealtimeEnd} from "./voiceAgent/realtime";
export {accountExport, accountDelete, accountDeletionWorker, accountPrivacyMaintenance} from './privacy/accountFunctions';

// Initialize Firebase Admin
admin.initializeApp();
