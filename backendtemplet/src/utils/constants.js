export const UserRoleEnum = {
  ADMIN: "admin",
  DONOR: "donor",
  RECIPIENT: "recipient",
};

export const AvailableUserRole = Object.values(UserRoleEnum);

export const ItemStatusEnum = {
  SENT: "sent",
  IN_PROGRESS: "in_progress",
  RECEIVED: "received",
};

export const AvailableItemStatusEnum = Object.values(ItemStatusEnum);
