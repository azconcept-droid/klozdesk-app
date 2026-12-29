/**
 * Shared shape for an empty Klozdesk workspace.
 *
 * Workspace JSON is persisted in Postgres through the API's `/api/workspace`
 * endpoint. The old `web/.data/workspaces.json` file is no longer used.
 */
export const EMPTY_WORKSPACE = {
  captures: [],
  proposals: [],
  reviewedFields: {},
  reviewHistory: [],
  workspaceDeals: [],
  fieldDefs: [],
};
