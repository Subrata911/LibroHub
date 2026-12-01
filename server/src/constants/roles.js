export const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  DEVELOPER: 'developer',
  ADMIN_DEVELOPER: 'admin_developer',
});

export const ROLE_IDS = Object.freeze({
  customer: 1,
  developer: 2,
  admin_developer: 3,
});

export const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
  'Refunded',
];

export const DELIVERY_STATUSES = ['Created', 'Dispatched', 'In Transit', 'Delivered', 'Exception'];
