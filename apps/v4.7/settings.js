export const SETTING_CHANGE = 'SETTING_CHANGE';
export const SETTING_SAVE = 'SETTING_SAVE';
export function settingsKey() {
  const session = JSON.parse(sessionStorage.getItem('old-mastodon:v4.7:session'));
  return `old-mastodon:v4.7:settings:${session.origin}:${session.accountId}`;
}
export function saveSettings() {
  return (dispatch,getState) => {
    localStorage.setItem(settingsKey(),JSON.stringify(getState().get('settings').delete('saved').toJS()));
    dispatch({type:SETTING_SAVE});
  };
}
export function changeSetting(path,value) {
  return dispatch => {dispatch({type:SETTING_CHANGE,path,value}); dispatch(saveSettings());};
}
