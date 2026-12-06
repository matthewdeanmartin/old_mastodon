import { isAxiosError } from 'axios';
import { apiRequestGet, apiRequestPut } from 'mastodon/api';
import type { NotificationPolicyJSON } from 'mastodon/api_types/notification_policies';

let policyMissing = false;
export const apiGetNotificationPolicy = async () => {
  if (policyMissing) return null;
  try {
    return await apiRequestGet<NotificationPolicyJSON>('v2/notifications/policy');
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) {
      policyMissing = true;
      return null;
    }
    throw error;
  }
};

export const apiUpdateNotificationsPolicy = (
  policy: Partial<NotificationPolicyJSON>,
) => apiRequestPut<NotificationPolicyJSON>('v2/notifications/policy', policy);
