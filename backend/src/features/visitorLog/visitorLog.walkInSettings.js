import organizationService from '../organization/organization.services.js';

export const MAX_WALK_IN_DESTINATIONS_CEILING = 25;

export const MULTI_VILLA_APPROVAL_MODES = Object.freeze([
  'ANY_ONE_VILLA',
  'ALL_VILLAS',
]);

export const DEFAULT_WALK_IN_SETTINGS = Object.freeze({
  maxDestinations: 10,
  multiVillaApprovalMode: 'ANY_ONE_VILLA',
});

export const resolveWalkInSettings = (stored) => {
  const maxDestinations =
    Number.isInteger(stored?.maxDestinations) &&
    stored.maxDestinations >= 1 &&
    stored.maxDestinations <= MAX_WALK_IN_DESTINATIONS_CEILING
      ? stored.maxDestinations
      : DEFAULT_WALK_IN_SETTINGS.maxDestinations;

  const multiVillaApprovalMode = MULTI_VILLA_APPROVAL_MODES.includes(
    stored?.multiVillaApprovalMode
  )
    ? stored.multiVillaApprovalMode
    : DEFAULT_WALK_IN_SETTINGS.multiVillaApprovalMode;

  return {
    maxDestinations,
    multiVillaApprovalMode,
  };
};

export const getWalkInSettings = async (orgId, session = null) => {
  const stored = await organizationService.getWalkInSettings(orgId, session);
  return resolveWalkInSettings(stored);
};

export const updateWalkInSettings = async (orgId, changes, session = null) => {
  const sanitized = {};
  if (changes?.maxDestinations !== undefined) {
    sanitized.maxDestinations = Number(changes.maxDestinations);
  }
  if (
    changes?.multiVillaApprovalMode !== undefined &&
    MULTI_VILLA_APPROVAL_MODES.includes(changes.multiVillaApprovalMode)
  ) {
    sanitized.multiVillaApprovalMode = changes.multiVillaApprovalMode;
  }
  const updated = await organizationService.updateWalkInSettings(orgId, sanitized, session);
  return resolveWalkInSettings(updated);
};

export default {
  MAX_WALK_IN_DESTINATIONS_CEILING,
  MULTI_VILLA_APPROVAL_MODES,
  DEFAULT_WALK_IN_SETTINGS,
  resolveWalkInSettings,
  getWalkInSettings,
  updateWalkInSettings,
};
