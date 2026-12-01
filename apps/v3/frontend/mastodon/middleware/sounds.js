// Sounds await an explicit browser permission workflow.
export default () => () => next => action => next(action);
