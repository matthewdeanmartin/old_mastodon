import { readInstance } from '../../../../server-compat.mjs';
import axios, { isAxiosError } from 'axios';

import { apiRequestGet } from 'mastodon/api';
import type {
  ApiTermsOfServiceJSON,
  ApiPrivacyPolicyJSON,
  ApiInstanceJSON,
  ApiExtendedDescriptionJSON,
  ApiTranslationLanguagesJSON,
  ApiDomainBlockJSON,
} from 'mastodon/api_types/instance';

export const apiGetTermsOfService = (version?: string) =>
  apiRequestGet<ApiTermsOfServiceJSON>(
    version
      ? `v1/instance/terms_of_service/${version}`
      : 'v1/instance/terms_of_service',
  );

export const apiGetPrivacyPolicy = () =>
  apiRequestGet<ApiPrivacyPolicyJSON>('v1/instance/privacy_policy');

export const apiGetInstance = (): Promise<ApiInstanceJSON> =>
  readInstance((path: 'v1/instance' | 'v2/instance') => apiRequestGet<ApiInstanceJSON>(path), axios.defaults.baseURL);

export const apiGetExtendedDescription = () =>
  apiRequestGet<ApiExtendedDescriptionJSON>('v1/instance/extended_description');

export const apiGetTranslationLanguages = async () => {
  try {
    return await apiRequestGet<ApiTranslationLanguagesJSON>(
      'v1/instance/translation_languages',
    );
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return {};
    throw error;
  }
};

export const apiGetDomainBlocks = () =>
  apiRequestGet<ApiDomainBlockJSON[]>('v1/instance/domain_blocks');
