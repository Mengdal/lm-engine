/**
 * Global chrome and shared-component strings: header, node selector,
 * assistant widget, empty/error/loading states, status labels, tables.
 * Domain terms follow docs/GLOSSARY.md.
 */
export default {
  // Header / account
  accountMenu: 'Account menu',
  owner: 'Owner',
  user: 'User',
  signOut: 'Sign out',
  selectNodeButton: 'Select rule engine node',
  selectNode: 'Select node',
  registeredEngineNodes: 'Registered engine nodes',
  noRuleEngineNode: 'No rule engine node is configured.',
  manageNodes: 'Manage nodes',
  featureUnavailable: 'Feature unavailable for selected target',
  backToOverview: 'Back to Overview',
  engineMismatch: '{feature} requires a {engine} target (current: {target}).',
  authRequired: 'Auth required',

  // Assistant
  openAssistant: 'Open AI assistant',
  assistantTitle: 'Operations agent',
  assistantNotConfigured: 'Assistant provider not configured',
  assistantPlaceholder: 'Ask about this page or live stack…',
  assistantDisabledPlaceholder: 'Assistant is not configured',
  suggestedQuestions: 'Suggested next questions',
  continueWith: 'Continue with',
  sendMessage: 'Send message',

  // Shared states
  somethingWentWrong: 'Something went wrong',
  loadErrorDescription: 'An error occurred while loading the data. Please try again.',
  retry: 'Retry',
  loading: 'Loading…',
  loadingData: 'Loading data…',

  // Status labels
  statusSuccess: 'Success',
  statusRunning: 'Running',
  statusError: 'Error',
  statusStopped: 'Stopped',
  statusWarning: 'Warning',
  statusPending: 'Pending',
  statusInfo: 'Info',

  // Table
  searchPlaceholder: 'Search…',
  noResults: 'No results found',
  refreshTable: 'Refresh table',
  firstPage: 'First page',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  lastPage: 'Last page',
  columns: 'Columns',
  rowsSelected: '{selected} of {total} row(s) selected.',
  pageOf: 'Page {page} of {total}',

  // Command palette
  commandPlaceholder: 'Type a command or search…',
  loadingNodeResources: 'Loading node resources…',
  suggestions: 'Suggestions',
  importConfiguration: 'Import configuration',
};
