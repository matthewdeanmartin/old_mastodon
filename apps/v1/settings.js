export const SETTING_CHANGE = 'SETTING_CHANGE';
export function settingsKey() {
  const session = JSON.parse(sessionStorage.getItem('old-mastodon:v1:session'));
  return `old-mastodon:v1:settings:${session.origin}:${session.accountId}`;
}
export function saveSettings() {
  return (_, getState) => localStorage.setItem(settingsKey(), JSON.stringify(getState().get('settings').toJS()));
}
export function changeSetting(key, value) {
  return dispatch => { dispatch({type:SETTING_CHANGE,key,value}); dispatch(saveSettings()); };
}
