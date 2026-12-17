/**
 * Security Rules Verification Suite (Dirty Dozen Payloads)
 * Designed for verification against @firebase/rules-unit-testing when running emulator tests.
 */

export const DIRTY_DOZEN_CASES = [
  {
    id: '01_unauthenticated_write',
    description: 'Unauthenticated user cannot create a saved place',
    auth: null,
    path: 'users/user123/savedPlaces/kaunas',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '02_unverified_email_write',
    description: 'User with unverified email cannot create a saved place',
    auth: { uid: 'user123', email_verified: false },
    path: 'users/user123/savedPlaces/kaunas',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '03_cross_user_access',
    description: 'User cannot read or write another user savedPlaces',
    auth: { uid: 'attacker', email_verified: true },
    path: 'users/victim/savedPlaces/kaunas',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '04_owner_id_spoofing',
    description: 'User cannot spoof ownerId inside payload',
    auth: { uid: 'attacker', email_verified: true },
    path: 'users/attacker/savedPlaces/kaunas',
    payload: { ownerId: 'victim', placeCode: 'kaunas' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '05_shadow_field_injection',
    description: 'Payload with extra shadow field is rejected by hasOnly()',
    auth: { uid: 'user123', email_verified: true },
    path: 'users/user123/savedPlaces/kaunas',
    payload: { isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '06_path_id_poisoning',
    description: 'Invalid placeCode document ID fails regex validation',
    auth: { uid: 'user123', email_verified: true },
    path: 'users/user123/savedPlaces/INVALID_ID!',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '07_oversized_name',
    description: 'Name exceeding 160 chars is rejected',
    auth: { uid: 'user123', email_verified: true },
    path: 'users/user123/savedPlaces/kaunas',
    payload: { name: 'a'.repeat(161) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '08_invalid_kind_enum',
    description: 'Kind outside place|station is rejected',
    auth: { uid: 'user123', email_verified: true },
    path: 'users/user123/savedPlaces/kaunas',
    payload: { kind: 'airport' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '09_out_of_bounds_coordinates',
    description: 'Latitude outside [-90, 90] is rejected',
    auth: { uid: 'user123', email_verified: true },
    path: 'users/user123/savedPlaces/kaunas',
    payload: { latitude: 250, longitude: 23.9 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '10_forged_created_at',
    description: 'Client-supplied timestamp not equal to request.time is rejected',
    auth: { uid: 'user123', email_verified: true },
    path: 'users/user123/savedPlaces/kaunas',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '11_mismatched_place_code',
    description: 'Payload placeCode must match document ID',
    auth: { uid: 'user123', email_verified: true },
    path: 'users/user123/savedPlaces/vilnius',
    payload: { placeCode: 'kaunas' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '12_immutable_field_update',
    description: 'Updating immutable ownerId or placeCode is rejected',
    auth: { uid: 'user123', email_verified: true },
    path: 'users/user123/savedPlaces/kaunas',
    payload: { placeCode: 'vilnius' },
    expected: 'PERMISSION_DENIED',
  },
];
