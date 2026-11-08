/**
 * API Services Barrel Export
 * 
 * Central export point for all API services.
 * 
 * @module services/api
 */

// Transaction Service
export { ApiTransactionService, apiTransactionService, toTransaction } from './transactionService';

// Account Service
export { ApiAccountService, apiAccountService, toAccount } from './accountService';

// User Service
export { ApiUserService, apiUserService, toUser } from './userService';
export type { ProfileUpdateData } from './userService';

// People Service
export { ApiPeopleService, apiPeopleService, toPerson, toPersonTransaction } from './peopleService';

// Business Service
export {
  ApiBusinessService,
  apiBusinessService,
  toBusiness,
  toBusinessTransaction,
} from './businessService';

// Category Service
export { ApiCategoryService, apiCategoryService, toCategory } from './categoryService';

// Attachment Service (receipt photos)
export {
  ApiAttachmentService,
  apiAttachmentService,
  toAttachment,
  ATTACHMENTS_BUCKET,
  MAX_ATTACHMENT_BYTES,
} from './attachmentService';

// Feedback Service (Settings → Feedback)
export {
  ApiFeedbackService,
  apiFeedbackService,
  validateFeedback,
  buildFeedbackRow,
  FEEDBACK_TYPES,
  FEEDBACK_MESSAGE_MAX,
} from './feedbackService';
export type { FeedbackValidationError } from './feedbackService';

// Supabase error/auth helpers
export { toServiceError, requireUserId, escapeLike } from './supabaseUtils';
