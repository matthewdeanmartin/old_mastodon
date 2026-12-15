export async function verifyAccount(readJson, session) {
  try {
    return await readJson(session.origin, '/api/v1/accounts/verify_credentials', {
      headers: { Authorization: `Bearer ${session.token}` },
    });
  } catch (error) {
    // Deny entry on every failure. Keep the saved credential available for a
    // fresh server check after a network interruption, timeout or rate limit.
    if (error instanceof TypeError || error.name === 'TimeoutError' ||
        error.status === 408 || error.status === 429 || error.status >= 500) {
      error.retryVerification = true;
    }
    throw error;
  }
}
