const defaultFamilyId = process.env.COI_NGUON_FAMILY_ID?.trim();
export const visibleFamilyIds = [
  ...new Set(
    [
      defaultFamilyId,
      ...(process.env.COI_NGUON_ADDITIONAL_FAMILY_IDS ?? "")
        .split(",")
        .map((id) => id.trim()),
    ].filter((id): id is string => Boolean(id)),
  ),
];
export const restrictedFamilies = visibleFamilyIds.length > 0;
export const familyHome = restrictedFamilies ? "/tree" : "/dashboard";
